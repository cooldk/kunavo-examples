"""Separate native Taskiq waiter failures from a task's stored outcome."""

import asyncio
import importlib.metadata
import json
import logging
import sys


NETWORK_EVENTS = []


def reject_network(event, args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.bind"}:
        NETWORK_EVENTS.append(event)
        raise RuntimeError("This fixture does not permit audited network operations")


sys.addaudithook(reject_network)

from taskiq import InMemoryBroker  # noqa: E402
from taskiq.brokers.inmemory_broker import InmemoryResultBackend  # noqa: E402


CHECKS = []


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    CHECKS.append(label)


class OneShotFaultBackend(InmemoryResultBackend):
    """Keep native storage, injecting one explicit error at a reader boundary."""

    def __init__(self):
        super().__init__()
        self.fail_ready_once = False
        self.fail_get_once = False

    async def is_result_ready(self, task_id):
        if self.fail_ready_once:
            self.fail_ready_once = False
            raise OSError("synthetic readiness-read outage")
        return await super().is_result_ready(task_id)

    async def get_result(self, task_id, with_logs=False):
        if self.fail_get_once:
            self.fail_get_once = False
            raise OSError("synthetic result-read outage")
        return await super().get_result(task_id, with_logs=with_logs)


class CaptureTaskiqErrors(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.ERROR)
        self.records = []

    def emit(self, record):
        self.records.append({
            "level": record.levelname,
            "exception_type": record.exc_info[0].__name__ if record.exc_info else None,
        })


async def run_case(name):
    started, release = asyncio.Event(), asyncio.Event()
    execution_trace = []
    backend = OneShotFaultBackend()
    broker = InMemoryBroker(propagate_exceptions=False).with_result_backend(backend)

    @broker.task
    async def sum_fixture(values: list[int]):
        execution_trace.append("started")
        started.set()
        await release.wait()
        if name == "task_error":
            execution_trace.append("raised")
            raise ValueError("synthetic task rejected its input")
        execution_trace.append("finished")
        return sum(values)

    await broker.startup()
    sibling_waiter = None
    try:
        handle = await sum_fixture.kiq([3, 5])
        original_id = handle.task_id
        await asyncio.wait_for(started.wait(), timeout=2)
        if name == "timeout":
            sibling_waiter = asyncio.create_task(handle.wait_result(check_interval=0.001, timeout=2))
        elif name == "poll_error":
            backend.fail_ready_once = True
        elif name in {"get_error", "task_error"}:
            release.set()
            await broker.wait_all()
            if name == "get_error":
                backend.fail_get_once = True

        waiter_exception = None
        first_result = None
        try:
            first_result = await handle.wait_result(check_interval=0.001, timeout=0.01)
        except Exception as error:
            waiter_exception = {
                "type": type(error).__name__,
                "cause_type": type(error.__cause__).__name__ if error.__cause__ else None,
            }
        before = {
            "execution_trace": execution_trace.copy(),
            "release_open": release.is_set(),
            "native_is_ready": await handle.is_ready(),
        }
        expected_error = {
            "timeout": {"type": "TaskiqResultTimeoutError", "cause_type": None},
            "poll_error": {"type": "ResultIsReadyError", "cause_type": "OSError"},
            "get_error": {"type": "ResultGetError", "cause_type": "OSError"},
            "task_error": None,
        }[name]
        check(waiter_exception == expected_error, f"{name}: exact native waiter exception boundary")
        if name in {"timeout", "poll_error"}:
            check(before == {"execution_trace": ["started"], "release_open": False, "native_is_ready": False},
                  f"{name}: producer still blocked and no result ready after waiter failure")
        elif name == "get_error":
            check(before == {"execution_trace": ["started", "finished"], "release_open": True, "native_is_ready": True},
                  "read failure occurs after a successful native producer result was stored")
        else:
            check(before["native_is_ready"] and first_result.is_err, "failed task is ready and wait_result returns its error result")

        sibling_pending = None
        if sibling_waiter is not None:
            sibling_pending = not sibling_waiter.done()
            check(sibling_pending, "short timeout did not cancel the concurrent longer waiter")
        release.set()
        await broker.wait_all()
        recovered = await handle.wait_result(check_interval=0.001, timeout=1)
        check(handle.task_id == original_id, f"{name}: same handle re-read without resubmitting")
        check(execution_trace.count("started") == 1, f"{name}: native producer ran exactly once in fixture")
        check(await handle.is_ready(), f"{name}: completed native result is ready")
        check(recovered.is_err == (name == "task_error"), f"{name}: stored error flag independent of waiter failure")
        check(recovered.return_value == (None if name == "task_error" else 8), f"{name}: independent result oracle")
        if sibling_waiter is not None:
            sibling_result = await asyncio.wait_for(sibling_waiter, timeout=2)
            check(not sibling_result.is_err and sibling_result.return_value == 8,
                  "longer waiter obtains the same native success after release")
        raised = None
        try:
            recovered.raise_for_error()
        except Exception as error:
            raised = type(error).__name__
        check(raised == ("ValueError" if name == "task_error" else None), f"{name}: explicit result.raise_for_error boundary")
        return {
            "case": name,
            "first_waiter_exception": waiter_exception,
            "before_recovery": before,
            "sibling_waiter_pending_after_short_timeout": sibling_pending,
            "same_handle_reused": True,
            "producer_execution_trace": execution_trace,
            "stored_result": {"is_err": recovered.is_err, "return_value": recovered.return_value,
                              "raise_for_error_exception": raised},
        }
    finally:
        release.set()
        if sibling_waiter is not None and not sibling_waiter.done():
            sibling_waiter.cancel()
            await asyncio.gather(sibling_waiter, return_exceptions=True)
        await broker.wait_all()
        await broker.shutdown()


async def main():
    check(importlib.metadata.version("taskiq") == "0.13.0", "pinned Taskiq version")
    logger = logging.getLogger("taskiq")
    capture = CaptureTaskiqErrors()
    previous_handlers, previous_propagate = logger.handlers[:], logger.propagate
    logger.handlers, logger.propagate = [capture], False
    try:
        cases = [await asyncio.wait_for(run_case(name), timeout=5)
                 for name in ["timeout", "poll_error", "get_error", "task_error"]]
    finally:
        logger.handlers, logger.propagate = previous_handlers, previous_propagate
    check(capture.records == [{"level": "ERROR", "exception_type": "ValueError"}],
          "expected native task error logged exactly once and retained in report")
    check(NETWORK_EVENTS == [], "no audited network operation attempted")
    print(json.dumps({
        "taskiq_version": "0.13.0",
        "native_execution": "InMemoryBroker -> Receiver -> registered async task -> InmemoryResultBackend",
        "fault_injection": "one readiness-read or result-read OSError in backend subclass; no external backend",
        "synthetic_inputs": [3, 5],
        "network_boundary": "Python audit hook rejects connect/getaddrinfo/bind; not an OS sandbox",
        "network_events": NETWORK_EVENTS,
        "cases": cases,
        "captured_native_error_logs": capture.records,
        "checks_passed": len(CHECKS),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
