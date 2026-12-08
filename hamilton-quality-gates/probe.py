"""Run native Hamilton data-quality gates with synthetic, unitless values."""
from __future__ import annotations
import importlib.metadata
import json
import logging
import os
from pathlib import Path
import platform
import socket
import subprocess
import sys
import tempfile

TCP_ATTEMPTS = []
def deny_tcp(*args, **kwargs):
    TCP_ATTEMPTS.append("blocked")
    raise RuntimeError("Fixture Python TCP guard blocked an attempted connection")

# The SDK process receives no inherited secrets; this is not an OS sandbox.
socket.socket.connect = deny_tcp
socket.socket.connect_ex = deny_tcp
socket.create_connection = deny_tcp
CHECKS = []
def check(label, actual, expected):
    if actual != expected:
        raise AssertionError(f"{label}: {actual!r} != {expected!r}")
    CHECKS.append(label)


def run_fixture():
    from hamilton import driver
    from hamilton.data_quality.base import DataValidationError, ValidationResult
    from hamilton.lifecycle import NodeExecutionHook
    import flow

    class Observation(NodeExecutionHook):
        def __init__(self):
            self.started = []
            self.completed = []
            self.validations = []
        def run_before_node_execution(self, *, node_name, **kwargs):
            self.started.append(node_name)
        def run_after_node_execution(self, *, node_name, result, error, success, **kwargs):
            self.completed.append({"node": node_name, "success": success,
                                   "error": type(error).__name__ if error else None})
            if isinstance(result, ValidationResult):
                self.validations.append({"node": node_name, "passes": result.passes,
                                         "diagnostics": result.diagnostics})

    class RecordLogs(logging.Handler):
        def __init__(self):
            super().__init__(); self.events = []
        def emit(self, record):
            self.events.append({"logger": record.name, "level": record.levelname,
                                "message": record.getMessage()})

    logger = logging.getLogger("hamilton")
    logger.handlers = []
    logs = RecordLogs(); logger.addHandler(logs); logger.propagate = False
    logger.setLevel(logging.WARNING)
    cases = []
    valid, invalid = [0.2, 0.7, 0.8], [0.2, 1.7, 0.8]
    specifications = [
        ("default_warn_valid", "warn", valid, "mean_confidence"),
        ("default_warn_invalid", "warn", invalid, "mean_confidence"),
        ("fail_valid", "fail", valid, "mean_confidence"),
        ("fail_invalid", "fail", invalid, "mean_confidence"),
        ("unrelated_output_with_invalid_input", "fail", invalid, "unrelated_summary"),
    ]
    for name, mode, values, requested in specifications:
        observation = Observation(); logs.events.clear()
        dag = driver.Builder().with_config({"mode": mode}).with_modules(flow).with_adapters(observation).build()
        error_name = None; result = None
        try:
            result = dag.execute([requested], inputs={"raw_values": values})
        except DataValidationError:
            error_name = "DataValidationError"
        # Only validation logger events are counted; driver logs may also report a failure.
        validation_logs = [r for r in logs.events if r["logger"] == "hamilton.data_quality.base"]
        business_output = result[requested] if result is not None else None
        expected_valid = all(0.0 <= value <= 1.0 for value in values)
        unrelated = requested == "unrelated_summary"
        expected_failure = not unrelated and mode == "fail" and not expected_valid
        check(name + " outcome", error_name, "DataValidationError" if expected_failure else None)
        check(name + " output present", result is not None, not expected_failure)
        check(name + " validation count", len(observation.validations), 0 if unrelated else 1)
        if not unrelated:
            check(name + " validity is independent of severity", observation.validations[0]["passes"], expected_valid)
            check(name + " validator counted every row", observation.validations[0]["diagnostics"]["data_size"], len(values))
            check(name + " out-of-range count", observation.validations[0]["diagnostics"]["out_range"], sum(not 0.0 <= x <= 1.0 for x in values))
        check(name + " aggregate executed", "mean_confidence" in observation.started, not unrelated and not expected_failure)
        check(name + " raw producer executed", "confidence_series_raw" in observation.started, not unrelated)
        check(name + " validation log levels", [x["level"] for x in validation_logs], [] if unrelated or expected_valid else ["ERROR" if mode == "fail" else "WARNING"])
        if unrelated:
            check(name + " only requested branch ran", observation.started, ["unrelated_summary"])
            check(name + " output", business_output, "unrelated branch only")
        elif not expected_failure:
            # Independent arithmetic oracle; tolerate ordinary floating-point rounding.
            if abs(business_output - sum(values) / len(values)) > 1e-12:
                raise AssertionError(name + " disagrees with independent arithmetic oracle")
            CHECKS.append(name + " mean equals independent oracle")
        else:
            check(name + " failed gate native event", any(r["node"] == "confidence_series" and not r["success"] and r["error"] == "DataValidationError" for r in observation.completed), True)
        cases.append({"name": name, "mode": mode, "input": values, "requested": requested,
                      "outcome": error_name or "returned", "output": business_output,
                      "started_nodes": observation.started, "native_node_events": observation.completed,
                      "validation_results": observation.validations, "validation_log_levels": [r["level"] for r in validation_logs]})
    check("TCP attempts", len(TCP_ATTEMPTS), 0)
    return {"runtime": {"python": platform.python_version(), "apache-hamilton": importlib.metadata.version("apache-hamilton"),
                         "pandas": importlib.metadata.version("pandas")},
            "input_kind": "synthetic unitless confidence values, not measured model quality",
            "cases": cases, "checks": CHECKS, "check_count": len(CHECKS), "tcp_attempts": len(TCP_ATTEMPTS)}


def main():
    if sys.argv[1:] == ["--worker"]:
        print(json.dumps(run_fixture(), indent=2)); return
    with tempfile.TemporaryDirectory(prefix="hamilton-quality-gates-") as td:
        env = {key: os.environ[key] for key in ["PATH", "TMPDIR", "LANG"] if key in os.environ}
        env.update({"HOME": td, "XDG_CACHE_HOME": str(Path(td) / "cache"), "PYTHONDONTWRITEBYTECODE": "1"})
        proc = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--worker"], env=env, text=True, capture_output=True, timeout=90)
        if proc.returncode or proc.stderr:
            raise RuntimeError(f"Fixture worker failed: exit={proc.returncode}; stderr={proc.stderr}")
        print(proc.stdout, end="")

if __name__ == "__main__":
    main()
