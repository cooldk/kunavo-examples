"""Exact-search regression fixture; synthetic rows, no embedding/model service."""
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
    import lancedb
    import pyarrow as pa

    checks = 0

    def check(condition, message):
        nonlocal checks
        checks += 1
        if not condition:
            raise AssertionError(message)

    check(importlib.metadata.version("lancedb") == "0.42.1", "pinned LanceDB")
    check(importlib.metadata.version("pyarrow") == "26.0.1", "pinned Arrow")
    rows = [
        {"id": f"b{i}", "tenant": "B", "vector": [float(i), 0.0]}
        for i in range(1, 5)
    ] + [
        {"id": "a1", "tenant": "A", "vector": [10.0, 0.0]},
        {"id": "a2", "tenant": "A", "vector": [11.0, 0.0]},
    ]
    schema = pa.schema([
        ("id", pa.string()),
        ("tenant", pa.string()),
        ("vector", pa.list_(pa.float32(), 2)),
    ])

    def oracle(source, tenant, budget, prefilter):
        candidates = source
        if prefilter:
            candidates = [r for r in candidates if r["tenant"] == tenant]
        selected = sorted(candidates, key=lambda r: sum(x * x for x in r["vector"]))[:budget]
        return [{"id": r["id"], "tenant": r["tenant"], "_distance": sum(x * x for x in r["vector"])}
                for r in selected if r["tenant"] == tenant]

    with tempfile.TemporaryDirectory(prefix="lancedb-filter-budget-") as tmp:
        table = lancedb.connect(tmp).create_table("chunks", pa.Table.from_pylist(rows, schema=schema))
        check(table.count_rows() == 6, "six initial rows")
        check(table.list_indices() == [], "no vector or scalar index")

        observations = []

        def observe(label, source, tenant, budget, prefilter):
            # Fixed fixture literals; no user-supplied SQL or tenant identifiers.
            check(tenant in {"A", "absent"}, "fixed tenant literal")
            result = (table.search([0.0, 0.0]).distance_type("l2")
                      .bypass_vector_index()
                      .where(f"tenant = '{tenant}'", prefilter=prefilter)
                      .limit(budget).select(["id", "tenant", "_distance"]).to_list())
            check(result == oracle(source, tenant, budget, prefilter), label + " exact independent oracle")
            check(all(r["tenant"] == tenant for r in result), label + " predicate retained")
            observations.append({"case": label, "mode": "prefilter" if prefilter else "postfilter",
                                 "candidate_limit": budget, "matching_rows_in_table": table.count_rows(f"tenant = '{tenant}'"),
                                 "results": result})
            return result

        pre = observe("initial_pre_2", rows, "A", 2, True)
        post2 = observe("initial_post_2", rows, "A", 2, False)
        post5 = observe("initial_post_5", rows, "A", 5, False)
        post6 = observe("initial_post_6", rows, "A", 6, False)
        check([len(x) for x in [pre, post2, post5, post6]] == [2, 0, 1, 2], "initial budget boundary")

        added = [{"id": f"x{i}", "tenant": "B", "vector": [float(i) / 10, 0.0]} for i in range(1, 9)]
        table.add(pa.Table.from_pylist(added, schema=schema))
        combined = rows + added
        check(table.count_rows() == 14, "only appended rows changed corpus")
        check(table.count_rows("tenant = 'A'") == 2, "matching partition unchanged")
        after_pre = observe("after_append_pre_2", combined, "A", 2, True)
        after_post6 = observe("after_append_post_6", combined, "A", 6, False)
        after_post14 = observe("after_append_post_14", combined, "A", 14, False)
        absent = observe("absent_tenant_pre_2", combined, "absent", 2, True)
        check(after_pre == pre, "matching top two unchanged")
        check(after_post6 == [], "formerly sufficient fixed budget is insufficient")
        check(after_post14 == pre, "all-row candidate budget restores both in this exact fixture")
        check(absent == [] and observations[-1]["matching_rows_in_table"] == 0, "true absence control")
        check(observations[1]["matching_rows_in_table"] == observations[5]["matching_rows_in_table"] == 2,
              "empty postfilter result is not corpus absence")
        check(table.list_indices() == [], "search remained unindexed")

    check(not attempts, "no guarded Python TCP attempts")
    return {
        "versions": {"lancedb": importlib.metadata.version("lancedb"), "pyarrow": importlib.metadata.version("pyarrow")},
        "fixture": "synthetic 2D vectors; real LanceDB Embedded; exact l2; no index/embeddings/model",
        "observations": observations,
        "checks_passed": checks,
        "python_tcp_attempts": len(attempts),
        "network_scope": "common Python TCP methods guarded before third-party imports; not an OS or native-Rust network sandbox",
    }


if __name__ == "__main__":
    if sys.argv[1:] == ["--worker"]:
        print(json.dumps(worker(), indent=2))
    else:
        with tempfile.TemporaryDirectory(prefix="lancedb-fixture-env-") as tmp:
            env = {"PATH": os.defpath, "TMPDIR": tmp, "LANG": "C.UTF-8"}
            child = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--worker"],
                                   env=env, capture_output=True, text=True)
            sys.stdout.write(child.stdout)
            sys.stderr.write(child.stderr)
            raise SystemExit(child.returncode)
