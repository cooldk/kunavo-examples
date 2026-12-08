"""Native Qdrant local-mode process ownership regression; synthetic vectors only."""
from __future__ import annotations

import importlib.metadata
import json
import os
from pathlib import Path
import platform
import socket
import subprocess
import sys
import tempfile

ATTEMPTS = []

def deny_tcp(*args, **kwargs):
    ATTEMPTS.append("blocked")
    raise RuntimeError("Network attempt blocked by the fixture TCP guard")

# Before third-party imports. This is a Python TCP guard, not an OS sandbox.
socket.socket.connect = deny_tcp
socket.socket.connect_ex = deny_tcp
socket.create_connection = deny_tcp

POINTS = [
    {"id": 1, "vector": [0.0, 0.0], "payload": {"label": "synthetic-alpha"}},
    {"id": 2, "vector": [1.0, 0.0], "payload": {"label": "synthetic-beta"}},
    {"id": 3, "vector": [3.0, 0.0], "payload": {"label": "synthetic-gamma"}},
]
QUERY = [1.0, 0.0]
CHECKS = []

def check(label, actual, expected):
    if actual != expected:
        raise AssertionError(f"{label}: {actual!r} != {expected!r}")
    CHECKS.append(label)


def child(mode, path, env):
    proc = subprocess.run(
        [sys.executable, str(Path(__file__).resolve()), mode, str(path)],
        env=env, text=True, capture_output=True, timeout=40,
    )
    check(mode + " child exit", proc.returncode, 0)
    check(mode + " child stderr", proc.stderr, "")
    result = json.loads(proc.stdout)
    check(mode + " child TCP attempts", result["tcp_attempts"], 0)
    return result


def read_or_contend(mode, path):
    from qdrant_client import QdrantClient
    extra = {"force_disable_check_same_thread": True} if mode == "contend_thread_flag" else {}
    try:
        client = QdrantClient(path=path, **extra)
    except RuntimeError as exc:
        # Preserve the native error classification without publishing temp paths.
        message = str(exc)
        return {"outcome": "RuntimeError", "lock_message": "already accessed by another instance" in message,
                "server_guidance": "use Qdrant server instead" in message, "tcp_attempts": len(ATTEMPTS)}
    try:
        records = client.retrieve("fixture", ids=[1, 2, 3], with_payload=True, with_vectors=True)
        rows = sorted([{"id": r.id, "vector": r.vector, "payload": r.payload} for r in records], key=lambda r: r["id"])
        hits = client.query_points("fixture", query=QUERY, limit=3).points
        return {"outcome": "read", "points": rows, "nearest_ids": [h.id for h in hits],
                "scores": [h.score for h in hits], "tcp_attempts": len(ATTEMPTS)}
    finally:
        client.close()


def run_owner(path, env):
    from qdrant_client import QdrantClient, models
    owner = QdrantClient(path=str(path))
    owner.create_collection("fixture", vectors_config=models.VectorParams(size=2, distance=models.Distance.EUCLID))
    owner.upsert("fixture", points=[models.PointStruct(**p) for p in POINTS])
    check("owner initial count", owner.count("fixture").count, 3)
    locked = []
    try:
        for mode in ["contend", "contend_thread_flag"]:
            result = child(mode, path, env)
            check(mode + " rejected", result["outcome"], "RuntimeError")
            check(mode + " is native ownership error", result["lock_message"], True)
            check(mode + " recommends server", result["server_guidance"], True)
            locked.append({"mode": mode, "outcome": result["outcome"], "native_lock_message": result["lock_message"]})
        check("owner remains usable after contenders", owner.count("fixture").count, 3)
    finally:
        owner.close()
    try:
        owner.count("fixture")
    except RuntimeError as exc:
        closed = "closed" in str(exc).lower()
    else:
        closed = False
    check("closed owner rejects reuse", closed, True)
    reopened = []
    # Independent Euclidean oracle uses fixture numbers, not Qdrant output.
    oracle = sorted(((sum((p["vector"][i] - QUERY[i]) ** 2 for i in range(2)) ** 0.5, p["id"]) for p in POINTS))
    for mode in ["read_after_owner_close", "read_after_previous_reader_close"]:
        result = child(mode, path, env)
        check(mode + " reopened", result["outcome"], "read")
        check(mode + " exact persisted point contents", result["points"], POINTS)
        check(mode + " ids match oracle", result["nearest_ids"], [point_id for _, point_id in oracle])
        check(mode + " scores match oracle", result["scores"], [distance for distance, _ in oracle])
        reopened.append({"mode": mode, **result})
    left, right, fresh = [QdrantClient(":memory:") for _ in range(3)]
    try:
        for client, point in [(left, POINTS[0]), (right, POINTS[1])]:
            client.create_collection("fixture", vectors_config=models.VectorParams(size=2, distance=models.Distance.EUCLID))
            client.upsert("fixture", points=[models.PointStruct(**point)])
        left_ids = [r.id for r in left.scroll("fixture")[0]]
        right_ids = [r.id for r in right.scroll("fixture")[0]]
        check("left memory ids", left_ids, [1])
        check("right memory ids", right_ids, [2])
        check("fresh memory has no collection", fresh.collection_exists("fixture"), False)
    finally:
        left.close(); right.close(); fresh.close()
    check("owner worker TCP attempts", len(ATTEMPTS), 0)
    return {"runtime": {"python": platform.python_version(), "qdrant-client": importlib.metadata.version("qdrant-client"),
                         "portalocker": importlib.metadata.version("portalocker")},
            "scenario": "local path ownership and explicit-close lifecycle, not server concurrency",
            "locked_contenders": locked, "closed_owner_rejected": closed, "reopened_readers": reopened,
            "memory_instances": {"left_ids": left_ids, "right_ids": right_ids, "fresh_has_collection": False},
            "checks": CHECKS, "check_count": len(CHECKS), "tcp_attempts": len(ATTEMPTS)}


def main():
    if len(sys.argv) == 3:
        mode, path = sys.argv[1:]
        if mode == "owner":
            print(json.dumps(run_owner(Path(path), dict(os.environ)), indent=2))
        else:
            print(json.dumps(read_or_contend(mode, path)))
        return
    with tempfile.TemporaryDirectory(prefix="qdrant-local-ownership-") as td:
        root = Path(td)
        # Do not inherit API keys or user configuration into any SDK process.
        env = {key: os.environ[key] for key in ["PATH", "TMPDIR", "LANG"] if key in os.environ}
        env.update({"HOME": str(root / "home"), "XDG_CACHE_HOME": str(root / "cache"), "PYTHONDONTWRITEBYTECODE": "1"})
        Path(env["HOME"]).mkdir()
        proc = subprocess.run([sys.executable, str(Path(__file__).resolve()), "owner", str(root / "database")],
                              env=env, capture_output=True, text=True, timeout=180)
        if proc.returncode or proc.stderr:
            raise RuntimeError(f"Owner worker failed: exit={proc.returncode}; stderr={proc.stderr}")
        print(proc.stdout, end="")

if __name__ == "__main__":
    main()
