"""Run a read-only Go test overlay against a local Gortex source checkout."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 run.py /path/to/gortex")

root = Path(sys.argv[1]).resolve(strict=True)
fixture = Path(__file__).resolve().parent / "testdata" / "kunavo_stage_test.go"
package = root / "internal" / "llm" / "provider"
if not (package / "provider.go").is_file() or not (root / "go.mod").is_file():
    raise SystemExit("Expected the Gortex repository root")
target = package / fixture.name
if target.exists():
    raise SystemExit(f"Overlay path already exists: {target}")

# Keep local toolchain and cache paths, without passing API credentials to tests.
keep = ("PATH", "HOME", "TMPDIR", "TMP", "TEMP", "SYSTEMROOT", "USERPROFILE",
        "GOPATH", "GOROOT", "GOCACHE", "GOMODCACHE", "GOMAXPROCS",
        "CC", "CXX", "SDKROOT", "DEVELOPER_DIR")
env = {name: os.environ[name] for name in keep if name in os.environ}
env.update(GOENV="off", GOWORK="off", GOTOOLCHAIN="local", GOPROXY="off",
           GOTELEMETRY="off", CGO_ENABLED="1")

with tempfile.TemporaryDirectory(prefix="gortex-overlay-") as tmp:
    overlay = Path(tmp) / "overlay.json"
    overlay.write_text(json.dumps({"Replace": {str(target): str(fixture)}}),
                       encoding="utf-8")
    result = subprocess.run(
        ["go", "test", "-mod=readonly", "-buildvcs=false", "-trimpath",
         "-race", "-count=1", "-v", "-overlay", str(overlay),
         "-run", "^TestKunavoStage$", "./internal/llm/provider"],
        cwd=root, env=env,
    )
    raise SystemExit(result.returncode)
