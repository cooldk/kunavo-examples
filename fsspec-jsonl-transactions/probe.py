"""Observe real fsspec local transactions on small synthetic JSONL exports."""

import hashlib
import importlib.metadata
import json
from pathlib import Path
import sys
import tempfile


NETWORK_EVENTS = []


def reject_network(event, args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.bind"}:
        NETWORK_EVENTS.append(event)
        raise RuntimeError("The fixture does not permit audited network operations")


sys.addaudithook(reject_network)

import fsspec  # noqa: E402


CHECKS = []
BASE = b'{"request_id":"synthetic-old","tokens":3}\n'
NEW = b'{"request_id":"synthetic-new","tokens":5}\n'
PARTIAL = b'{"request_id":"synthetic-partial"'


class SyntheticAbort(Exception):
    pass


def check(condition, label):
    if not condition:
        raise AssertionError(label)
    CHECKS.append(label)


def snapshot(path):
    data = path.read_bytes()
    try:
        rows = [json.loads(line) for line in data.splitlines()]
        valid = True
    except json.JSONDecodeError:
        rows, valid = None, False
    return {
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "text": data.decode(),
        "valid_jsonl": valid,
        "request_ids": [row["request_id"] for row in rows] if rows is not None else None,
    }


def run_case(mode, abort, partial):
    with tempfile.TemporaryDirectory(prefix="fsspec-jsonl-fixture-") as directory:
        destination = Path(directory) / "usage.jsonl"
        destination.write_bytes(BASE)
        # A fresh instance keeps independent failure cases from sharing cached state.
        fs = fsspec.filesystem("file", skip_instance_cache=True)
        before = snapshot(destination)
        during = None
        observed_error = None
        payload = PARTIAL if partial else NEW
        try:
            with fs.transaction:
                with fs.open(destination, mode) as stream:
                    if mode == "wb":
                        stream.write(BASE)
                    stream.write(payload)
                during = snapshot(destination)
                if abort:
                    raise SyntheticAbort("synthetic producer stopped")
        except Exception as error:
            observed_error = {
                "type": type(error).__name__,
                "message": str(error),
                "context_type": type(error.__context__).__name__ if error.__context__ else None,
            }
        after = snapshot(destination)
        name = f"{mode}_{'abort' if abort else 'commit'}_{'partial' if partial else 'complete'}"
        check(before["text"].encode() == BASE, f"{name}: independent initial bytes")
        expected_during = BASE + payload if mode == "ab" else BASE
        expected_after = BASE + payload if mode == "ab" or not abort else BASE
        check(during["text"].encode() == expected_during, f"{name}: visibility before transaction exit")
        check(after["text"].encode() == expected_after, f"{name}: exact bytes after transaction exit")
        check(after["valid_jsonl"] == (not partial or mode == "wb" and abort), f"{name}: independent JSONL acceptance")
        if mode == "ab":
            check(observed_error is not None and observed_error["type"] == "AttributeError", f"{name}: native append completion error")
            check("temp" in observed_error["message"], f"{name}: native missing staging attribute")
            check(observed_error["context_type"] == ("SyntheticAbort" if abort else None), f"{name}: producer exception remains in context")
        elif abort:
            check(observed_error == {
                "type": "SyntheticAbort", "message": "synthetic producer stopped", "context_type": None,
            }, f"{name}: producer abort propagates unchanged")
        else:
            check(observed_error is None, f"{name}: full replacement commits without error")
        # Observe a later ordinary write on the same actual filesystem instance.
        followup = Path(directory) / "followup.jsonl"
        with fs.open(followup, "wb") as stream:
            stream.write(BASE)
        check(followup.read_bytes() == BASE, f"{name}: subsequent ordinary write remains visible")
        return {
            "case": name,
            "mode": mode,
            "producer_abort": abort,
            "incomplete_new_record": partial,
            "before": before,
            "before_transaction_exit": during,
            "after_transaction_exit": after,
            "exception": observed_error,
            "subsequent_ordinary_write_visible": True,
        }


def main():
    check(importlib.metadata.version("fsspec") == "2026.9.0", "pinned fsspec version")
    cases = [run_case(mode, abort, partial) for mode, abort, partial in [
        ("ab", False, False),
        ("ab", True, False),
        ("wb", False, False),
        ("wb", True, False),
        ("ab", True, True),
        ("wb", True, True),
    ]]
    check(NETWORK_EVENTS == [], "no audited network operation attempted")
    print(json.dumps({
        "fsspec_version": "2026.9.0",
        "backend": "LocalFileSystem (file)",
        "synthetic_records": True,
        "writer_count_per_case": 1,
        "network_boundary": "Python audit hook rejects connect/getaddrinfo/bind; not an OS sandbox",
        "network_events": NETWORK_EVENTS,
        "cases": cases,
        "checks_passed": len(CHECKS),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
