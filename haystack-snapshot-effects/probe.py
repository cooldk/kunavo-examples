"""Native Haystack snapshot-resume fixture; all effects are in-memory records."""

from __future__ import annotations

import json
import os
import platform
import socket
from contextlib import ExitStack
from importlib.metadata import version
from tempfile import TemporaryDirectory
from unittest.mock import patch

# Set before importing Haystack; no API credentials are read or needed.
os.environ["HAYSTACK_TELEMETRY_ENABLED"] = "false"

from haystack import Pipeline, component
from haystack.core.errors import PipelineRuntimeError
from haystack.dataclasses import PipelineSnapshot


@component
class Prepare:
    def __init__(self):
        self.calls = 0

    @component.output_types(operation_id=str)
    def run(self, operation_id: str):
        self.calls += 1
        return {"operation_id": operation_id}


@component
class SimulatedWrite:
    """A synthetic receiver: append a record, optionally lose its acknowledgement."""

    def __init__(self, failure_point: str, deduplicate: bool):
        self.failure_point = failure_point
        self.deduplicate = deduplicate
        self.calls = 0
        self.effects: list[str] = []
        self.receipts: dict[str, str] = {}
        self.seen_ids: list[str] = []

    @component.output_types(receipt=str)
    def run(self, operation_id: str):
        self.calls += 1
        self.seen_ids.append(operation_id)
        if self.calls == 1 and self.failure_point == "before_effect":
            raise RuntimeError("synthetic failure before the write")
        if self.deduplicate and operation_id in self.receipts:
            return {"receipt": self.receipts[operation_id]}
        self.effects.append(operation_id)
        receipt = f"receipt-{len(self.effects)}"
        self.receipts[operation_id] = receipt
        if self.calls == 1 and self.failure_point == "after_effect":
            raise RuntimeError("synthetic lost acknowledgement after the write")
        return {"receipt": receipt}


@component
class ConsumeReceipt:
    def __init__(self):
        self.calls = 0

    @component.output_types(receipt=str)
    def run(self, receipt: str):
        self.calls += 1
        return {"receipt": receipt}


def run_case(name: str, failure_point: str, deduplicate: bool):
    prepare = Prepare()
    writer = SimulatedWrite(failure_point=failure_point, deduplicate=deduplicate)
    consume = ConsumeReceipt()
    pipe = Pipeline()
    pipe.add_component("prepare", prepare)
    pipe.add_component("writer", writer)
    pipe.add_component("consume", consume)
    pipe.connect("prepare.operation_id", "writer.operation_id")
    pipe.connect("writer.receipt", "consume.receipt")
    captured: list[PipelineSnapshot] = []

    def capture(snapshot):
        captured.append(snapshot)
        return "in-memory-fixture"

    try:
        pipe.run({"prepare": {"operation_id": "operation-001"}}, snapshot_callback=capture)
    except PipelineRuntimeError as error:
        snapshot = error.pipeline_snapshot
        assert error.component_name == "writer"
        assert snapshot is not None and captured == [snapshot]
    else:
        raise AssertionError("Expected the first synthetic write attempt to fail")
    before = {"prepare": prepare.calls, "writer": writer.calls, "consume": consume.calls,
              "effects": len(writer.effects)}
    assert before["prepare"] == 1 and before["writer"] == 1 and before["consume"] == 0
    # Round-trip data through JSON, but deliberately keep it off disk.
    restored = PipelineSnapshot.from_dict(json.loads(json.dumps(snapshot.to_dict())))
    result = pipe.run({}, pipeline_snapshot=restored, snapshot_callback=capture)
    assert prepare.calls == 1 and writer.calls == 2 and consume.calls == 1
    assert writer.seen_ids == ["operation-001", "operation-001"]
    assert len(captured) == 1
    expected_effects = 2 if failure_point == "after_effect" and not deduplicate else 1
    assert len(writer.effects) == expected_effects
    assert result == {"consume": {"receipt": f"receipt-{expected_effects}"}}
    return {
        "case": name,
        "failure_point": failure_point,
        "receiver_deduplication": deduplicate,
        "before_resume": before,
        "snapshot_successful_visits": snapshot.pipeline_state.component_visits,
        "after_resume": {"prepare": prepare.calls, "writer": writer.calls,
                         "consume": consume.calls, "effects": len(writer.effects)},
        "writer_operation_ids": writer.seen_ids,
        "result": result,
    }


def main():
    assert version("haystack-ai") == "3.5.0", "Use the pinned version"
    network_attempts = []

    def reject(*args, **kwargs):
        network_attempts.append("blocked TCP attempt")
        raise RuntimeError("TCP connections are not part of this offline fixture")

    with TemporaryDirectory(prefix="haystack-snapshot-fixture-") as temp_dir, ExitStack() as stack:
        # Even with a snapshot callback, Haystack creates its default directory.
        # Redirect only that filesystem helper, not snapshot creation or resume.
        stack.enter_context(patch("haystack.core.pipeline.pipeline._get_output_dir", return_value=temp_dir))
        for target, name in [(socket.socket, "connect"), (socket.socket, "connect_ex"),
                             (socket, "create_connection")]:
            stack.enter_context(patch.object(target, name, reject))
        rows = [
            run_case("before_effect", "before_effect", False),
            run_case("after_effect_unprotected", "after_effect", False),
            run_case("after_effect_deduplicated", "after_effect", True),
        ]
    assert network_attempts == []
    assert [row["after_resume"]["effects"] for row in rows] == [1, 2, 1]
    print(json.dumps({
        "haystack_ai": version("haystack-ai"),
        "python": platform.python_version(),
        "runtime": "native Pipeline, PipelineRuntimeError and JSON-round-tripped PipelineSnapshot",
        "effects": "synthetic in-memory records, not external writes or model calls",
        "network_guard": "Python TCP entry points after imports; not an OS network sandbox",
        "guarded_tcp_attempts": len(network_attempts),
        "cases": rows,
        "checks": "all assertions passed",
    }, indent=2))


if __name__ == "__main__":
    main()
