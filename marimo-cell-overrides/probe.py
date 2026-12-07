"""Programmatic marimo cell override comparison; no editor or web server."""
from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def worker() -> dict:
    import socket
    attempts = []

    def deny(*args, **kwargs):
        attempts.append("attempt")
        raise RuntimeError("Python TCP connection disabled for this fixture")

    socket.socket.connect = deny
    socket.socket.connect_ex = deny
    socket.create_connection = deny

    import importlib.metadata
    import grouped
    import split
    import trace_store

    checks = 0

    def check(condition, message):
        nonlocal checks
        checks += 1
        if not condition:
            raise AssertionError(message)

    check(importlib.metadata.version("marimo") == "0.26.1", "pinned marimo")
    observations = []
    cases = [
        ("grouped_default", grouped.app, None, 2, 1,
         ["grouped.config", "grouped.fixture_data", "grouped.selection"]),
        ("grouped_partial", grouped.app, {"batch_size": 1}, None, None, []),
        ("grouped_full", grouped.app, {"batch_size": 1, "offset": 2}, 1, 2,
         ["grouped.fixture_data", "grouped.selection"]),
        ("split_default", split.app, None, 2, 1,
         ["split.batch_parameter", "split.offset_parameter", "split.fixture_data", "split.selection"]),
    ]
    for size in (1, 2, 3):
        cases.append((f"split_sweep_{size}", split.app, {"batch_size": size}, size, 1,
                      ["split.offset_parameter", "split.fixture_data", "split.selection"]))
    for name, app, overrides, expected_size, expected_offset, expected_trace in cases:
        trace_store.calls.clear()
        try:
            _, definitions = app.run(defs=overrides)
        except Exception as exc:
            # Unexpected errors propagate; the precise observed missing-ref diagnostic is checked.
            check(name == "grouped_partial", "only incomplete grouped overrides may fail")
            check(type(exc).__name__ == "IncompleteRefsError", "precise native error")
            check("Missing: ['offset']" in str(exc), "missing definition identified")
            check(trace_store.calls == [], "rejection before any traced regular cell executed")
            observations.append({"case": name, "overrides": overrides, "error_type": type(exc).__name__,
                                 "missing_definition": "offset", "executed_cells": list(trace_store.calls),
                                 "result": None})
            continue
        check(name != "grouped_partial", "incomplete override must not silently merge")
        check(definitions["batch_size"] == expected_size, name + " batch size")
        check(definitions["offset"] == expected_offset, name + " offset")
        check(definitions["values"] == [10, 20, 30, 40], name + " synthetic data unchanged")
        expected = [value for index, value in enumerate([10, 20, 30, 40])
                    if expected_offset <= index < expected_offset + expected_size]
        check(definitions["selected"] == expected, name + " independent range oracle")
        check(sorted(trace_store.calls) == sorted(expected_trace), name + " exact executed cell set")
        check(trace_store.calls[-1] == name.split("_")[0] + ".selection", name + " downstream executes last")
        observations.append({"case": name, "overrides": overrides, "error_type": None,
                             "executed_cells": sorted(trace_store.calls),
                             "result": {"batch_size": definitions["batch_size"], "offset": definitions["offset"],
                                        "selected": definitions["selected"]}})
    check(not attempts, "zero guarded Python TCP attempts")
    return {
        "marimo_version": importlib.metadata.version("marimo"),
        "scope": "real App.run(defs=...) on two notebook modules; synthetic values; no editor/session/browser",
        "observations": observations, "checks_passed": checks, "python_tcp_attempts": len(attempts),
        "network_scope": "common Python TCP methods guarded before third-party imports; not an OS sandbox",
    }


if __name__ == "__main__":
    if sys.argv[1:] == ["--worker"]:
        print(json.dumps(worker(), indent=2))
    else:
        with tempfile.TemporaryDirectory(prefix="marimo-overrides-fixture-") as tmp:
            env = {"PATH": os.defpath, "TMPDIR": tmp, "LANG": "C.UTF-8",
                   "XDG_CONFIG_HOME": tmp, "XDG_CACHE_HOME": tmp}
            child = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--worker"],
                                   env=env, capture_output=True, text=True)
            sys.stdout.write(child.stdout)
            sys.stderr.write(child.stderr)
            raise SystemExit(child.returncode)
