#!/usr/bin/env python3
"""Run released Langflow callbacks against a local synthetic HTTP service."""
from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent


def main() -> int:
    # A new process receives only fixture settings, never the caller's credentials
    # or proxy variables. No HOME override or existing application config is used.
    with tempfile.TemporaryDirectory(prefix="langflow-discovery-") as scratch:
        env = {
            "PATH": os.defpath,
            "NO_PROXY": "127.0.0.1,localhost",
            "TMPDIR": scratch,
            "LANGFLOW_CONFIG_DIR": scratch + "/config",
            "LANGFLOW_KNOWLEDGE_BASES_DIR": scratch + "/knowledge",
            "XDG_CONFIG_HOME": scratch + "/xdg-config",
            "XDG_CACHE_HOME": scratch + "/xdg-cache",
            "XDG_DATA_HOME": scratch + "/xdg-data",
            "LANGFLOW_DO_NOT_TRACK": "true",
            "LANGFLOW_DEACTIVATE_TRACING": "true",
            "LANGFLOW_SSRF_PROTECTION_ENABLED": "true",
            "LANGFLOW_CONNECTOR_SSRF_VALIDATION_ENABLED": "true",
            "LANGFLOW_CONNECTOR_SSRF_ALLOW_LOOPBACK": "true",
            "LANGFLOW_SSRF_ALLOWED_HOSTS": "127.0.0.1",
            "LOGURU_LEVEL": "CRITICAL",
        }
        result = subprocess.run(
            [sys.executable, str(ROOT / "worker.py")],
            cwd=scratch, env=env, text=True, capture_output=True, timeout=90,
        )
        if result.returncode:
            sys.stderr.write(result.stderr)
            return result.returncode
        report = json.loads(result.stdout)
        print(json.dumps(report, indent=2, sort_keys=True))
        return 0 if report["all_case_expectations_met"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
