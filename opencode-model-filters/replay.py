# SPDX-License-Identifier: MIT
"""Compare OpenCode models in eight isolated macOS profiles. Python 3.11+."""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

# Darwin arm64 package/bin/opencode, in CLI argument order.
VERSIONS = {
    "1.19.6": "caf965f08f58574a79a9b5b579856d1cf443e8ed55d310e3529ddd5ae8cf5698",
    "2.6.4": "e0b1bf9d9ff274667f11b3041672dd6ecde25e3ddd6dab2b178c3e7cdfb88593",
}

PROFILE = """
(version 1)
(allow default)
(deny network* file-write* process-exec signal)
(deny file-read* (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp")
                 (subpath "/private/var/folders") (subpath "/Library/Keychains")
                 (subpath "/private/etc/ssh") (subpath "/Library/Application Support/OpenCode"))
(allow signal (target same-sandbox))
(allow file-read-metadata)
(allow file-read* (literal (param "CLI")))
(allow process-exec (literal (param "CLI")))
(allow file-read* file-write* (subpath (param "ROOT")) (literal "/dev/null"))
"""

# v2 models --standalone starts a local server. Keep the provider port blocked.
LOOPBACK = """
(allow network-bind (local ip "localhost:*"))
(allow network-inbound (local ip "localhost:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny network-outbound (remote ip "localhost:9"))
"""


def config(case):
    models = {
        "claude-sonnet-5": {"name": "Claude Sonnet 5", "limit": {"context": 200000, "output": 64000}},
        "claude-haiku-5-5": {"name": "Claude Haiku 5.5", "limit": {"context": 1000000, "output": 128000}},
    }

    def provider(name, key, choices):
        return {"name": name, "npm": "@ai-sdk/openai-compatible", "models": choices,
                "options": {"baseURL": "http://127.0.0.1:9/v1", "apiKey": key}}

    slug = "kunavo" if case == "whitelist" else "desk"
    custom = provider("Kunavo", "{env:KUNAVO_API_KEY}", models)
    team = provider("Team", "fixture-only", {"demo-test": {"name": "Demo other provider"}})
    data = {"provider": {slug: custom, "team": team}, "small_model": f"{slug}/claude-haiku-5-5"}
    if case == "enable":
        data["enabled_providers"] = ["desk"]
    elif case == "disable":
        data["disabled_providers"] = ["kunavo"]
    elif case == "whitelist":
        custom["whitelist"] = list(models)
    return data


def capture(sandbox, cli, version, case, root):
    # Every case, including the alias control, has the same dummy environment key.
    env = {"PATH": os.defpath, "TERM": "dumb", "NO_COLOR": "1", "LANG": "en_US.UTF-8",
           "KUNAVO_API_KEY": "fixture-only"}
    for key in ("HOME", "TMPDIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"):
        (root / key).mkdir(parents=True)
        env[key] = str(root / key)
    for flag in "MODELS_FETCH AUTOUPDATE DEFAULT_PLUGINS CLAUDE_CODE EXTERNAL_SKILLS SHARE LSP_DOWNLOAD MOTD".split():
        env["OPENCODE_DISABLE_" + flag] = "1"
    folder = root / "XDG_CONFIG_HOME" / "opencode"
    folder.mkdir()
    (folder / "opencode.json").write_text(json.dumps(config(case)))
    work = root / "work"
    work.mkdir()
    standalone = version == "2.6.4"
    policy = PROFILE + (LOOPBACK if standalone else "")
    args = [sandbox, "-D", f"ROOT={root}", "-D", f"CLI={cli}", "-p", policy, cli, "models"]
    if standalone:
        args.append("--standalone")
    p = subprocess.run(args, env=env, cwd=work, capture_output=True, text=True,
                       stdin=subprocess.DEVNULL, timeout=45)
    visible = [s for s in p.stdout.splitlines() if s.startswith(("desk/", "kunavo/", "team/"))]
    return dict(v=int(version[0]), version=version, case=case, exit=p.returncode, visible=visible,
                stdout=p.stdout, stderr=p.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("v1", type=Path, help="opencode-darwin-arm64 1.19.6 executable")
    parser.add_argument("v2", type=Path, help="@opencode/cli-darwin-arm64 2.6.4 executable")
    args = parser.parse_args()
    sandbox = shutil.which("sandbox-exec", path=os.defpath)
    if not sandbox:
        parser.error("Requires macOS sandbox-exec. No unsandboxed fallback.")
    failed = False
    for (version, digest), source in zip(VERSIONS.items(), (args.v1, args.v2)):
        with tempfile.TemporaryDirectory(dir="/private/tmp") as tmp:
            root = Path(tmp).resolve()
            cli = root / "opencode"
            shutil.copyfile(source, cli)
            with cli.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                    parser.error(f"Unexpected SHA-256 for OpenCode {version}")
            cli.chmod(0o500)
            for case in ("alias", "enable", "disable", "whitelist"):
                row = capture(sandbox, cli, version, case, root / case)
                print(json.dumps(row), flush=True)
                failed |= row["exit"] != 0 or not row["visible"]
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
