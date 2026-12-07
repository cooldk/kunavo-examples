"""Native Dagster dynamic mapping fixture with synthetic, unitless integers."""
from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def worker() -> dict:
    import socket

    attempted_connections = []

    def deny(*args, **kwargs):
        attempted_connections.append("attempt")
        raise RuntimeError("Python TCP connection disabled in this fixture")

    socket.socket.connect = deny
    socket.socket.connect_ex = deny
    socket.create_connection = deny

    import importlib.metadata
    import dagster as dg

    checks = 0

    def check(condition, message):
        nonlocal checks
        checks += 1
        if not condition:
            raise AssertionError(message)

    check(importlib.metadata.version("dagster") == "1.13.32", "pinned Dagster")
    observations = []
    cases = [
        {"name": "required_empty", "required": True, "items": [], "keep": [],
         "summary": {"count": 0, "sum": 0}, "calls": [[]], "skips": [], "processed": []},
        {"name": "optional_empty", "required": False, "items": [], "keep": [],
         "summary": None, "calls": [], "skips": ["summarize"], "processed": []},
        {"name": "one_branch_kept", "required": True, "items": [1, 2], "keep": [2],
         "summary": {"count": 1, "sum": 20}, "calls": [[20]], "skips": ["process[k1]"],
         "processed": ["process[k2]"]},
        {"name": "all_branches_omitted", "required": True, "items": [1, 2], "keep": [],
         "summary": None, "calls": [], "skips": ["process[k1]", "process[k2]", "summarize"],
         "processed": []},
    ]
    for case in cases:
        summary_calls = []

        @dg.op(out=dg.DynamicOut(int, is_required=case["required"]))
        def source():
            for value in case["items"]:
                yield dg.DynamicOutput(value, mapping_key=f"k{value}")

        @dg.op(out=dg.Out(int, is_required=False))
        def keep_item(value: int):
            if value in case["keep"]:
                yield dg.Output(value)

        @dg.op
        def process(value: int) -> int:
            return value * 10

        @dg.op
        def summarize(values: list[int]) -> dict:
            summary_calls.append(list(values))
            return {"count": len(values), "sum": sum(values)}

        @dg.job
        def pipeline():
            summarize(source().map(keep_item).map(process).collect())

        with dg.DagsterInstance.ephemeral() as instance:
            check(instance.telemetry_enabled is False, "ephemeral instance telemetry disabled")
            result = pipeline.execute_in_process(
                instance=instance,
                run_config={"loggers": {"console": {"config": {"log_level": "CRITICAL"}}}},
            )
            started = sorted(e.step_key for e in result.all_events if e.is_step_start)
            succeeded = sorted(e.step_key for e in result.all_events if e.is_step_success)
            skipped = sorted(e.step_key for e in result.get_step_skipped_events())
            summary_events = [e for e in result.all_events
                              if e.event_type_value == "STEP_OUTPUT" and e.step_key == "summarize"]
            check(result.success, case["name"] + " job success")
            check(skipped == case["skips"], case["name"] + " native skipped steps")
            check(summary_calls == case["calls"], case["name"] + " actual function calls")
            check(sorted(s for s in started if s.startswith("process[")) == case["processed"],
                  case["name"] + " actual mapped processing")
            check(sorted(s for s in started if s.startswith("keep_item[")) ==
                  [f"keep_item[k{x}]" for x in case["items"]], case["name"] + " mapped fanout")
            check(("summarize" in succeeded) == (case["summary"] is not None),
                  case["name"] + " summary step success")
            check(len(summary_events) == int(case["summary"] is not None),
                  case["name"] + " summary output event")
            try:
                value = result.output_for_node("summarize")
                retrieval_error = None
            except dg.DagsterInvariantViolationError as exc:
                value = None
                retrieval_error = type(exc).__name__
            check(value == case["summary"], case["name"] + " retrieved summary")
            check((retrieval_error is None) == (case["summary"] is not None),
                  case["name"] + " missing output remains missing")
            observations.append({
                "case": case["name"], "dynamic_output_required": case["required"],
                "synthetic_items": case["items"], "items_kept": case["keep"],
                "job_success": result.success, "started_steps": started,
                "succeeded_steps": succeeded, "skipped_steps": skipped,
                "summary_calls": summary_calls, "summary_output_present": bool(summary_events),
                "summary_output": value, "output_lookup_error": retrieval_error,
            })
    check(not attempted_connections, "no guarded Python TCP attempts")
    return {
        "dagster_version": importlib.metadata.version("dagster"),
        "scope": "real in-process Dagster jobs and events; synthetic unitless inputs; no model or worker service",
        "observations": observations, "checks_passed": checks,
        "python_tcp_attempts": len(attempted_connections),
        "network_scope": "common Python TCP methods guarded before third-party imports; not an OS sandbox",
    }


if __name__ == "__main__":
    if sys.argv[1:] == ["--worker"]:
        print(json.dumps(worker(), indent=2))
    else:
        with tempfile.TemporaryDirectory(prefix="dagster-dynamic-fixture-") as tmp:
            env = {"PATH": os.defpath, "TMPDIR": tmp, "LANG": "C.UTF-8", "DAGSTER_HOME": tmp}
            child = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--worker"],
                                   env=env, capture_output=True, text=True)
            sys.stdout.write(child.stdout)
            sys.stderr.write(child.stderr)
            raise SystemExit(child.returncode)
