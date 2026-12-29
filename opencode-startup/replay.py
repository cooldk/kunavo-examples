"""Local OpenCode model-list fixture for macOS arm64, Python 3.11+."""
from __future__ import annotations

import hashlib
import json
import os
import runpy
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

POLICY = runpy.run_path(str(Path(__file__).resolve().parents[1] / "opencode-model-filters/replay.py"))
VERSIONS = {
    "2.6.7": "c9590fb67689521185e5f7d640c34ac40a7bde4a4cd5bc11aefb5c73d78e2edc",
    "2.7.0": "78c50eaf4820dfbd04fb4124aef1102abc80e794a6534ee14fec4a29e1f0c830"
}


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.server.paths.append(self.path)
        if self.server.missing or self.path != "/openai/v1/models":
            self.send_error(404)
            return
        payload = {"object": "list", "data": [
            {"id": key, "object": "model", "owned_by": "fictional-lab"}
            for key in ("lab-model", "lab-extra")
        ]}
        data = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        self.server.posts += 1
        self.send_error(405)


def run_case(cli: Path, case: str):
    with tempfile.TemporaryDirectory(dir="/tmp") as tmp, ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        home = Path(tmp).resolve()
        env = {"PATH": os.defpath, "TERM": "dumb", "NO_COLOR": "1", "LANG": "en_US.UTF-8",
               "ALL_PROXY": "http://127.0.0.1:9", "NO_PROXY": "127.0.0.1,localhost"}
        for key in ("HOME", "TMPDIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"):
            (home / key).mkdir()
            env[key] = str(home / key)
        for option in "MODELS_FETCH AUTOUPDATE DEFAULT_PLUGINS CLAUDE_CODE EXTERNAL_SKILLS SHARE LSP_DOWNLOAD MOTD".split():
            env["OPENCODE_DISABLE_" + option] = "1"
        work = home / "work"
        work.mkdir()
        server.paths, server.posts, server.missing = [], 0, case == "missing"
        config = {"name": "Gateway Lab", "package": "@opencode/ai/providers/openai-compatible",
                  "settings": {"baseURL": f"http://127.0.0.1:{server.server_port}/openai/v1"}}
        if case != "ok":
            config["models"] = {"custom": {"modelID": "custom-name"}}
        if case in ("ok", "missing"):
            config["discovery"] = {"format": "openai"}
        else:
            folder = home / "XDG_CONFIG_HOME/opencode/plugins"
            folder.mkdir(parents=True)
            delay = 8000 if case == "slow" else 0
            (folder / "delay.ts").write_text(
                'import { Plugin } from "@opencode/plugin"\n'
                'export default Plugin.define({ id: "local-delay", async setup() { '
                'await new Promise(r => setTimeout(r, ' + str(delay) + ')) } })\n')
        (work / "opencode.json").write_text(json.dumps({"providers": {"gatewaylab": config}}))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            cmd = ["/usr/bin/sandbox-exec", "-D", f"ROOT={home}", "-D", f"CLI={cli}",
                   "-p", POLICY["PROFILE"] + POLICY["LOOPBACK"], str(cli), "models", "--standalone"]
            task = subprocess.run(cmd, cwd=work, env=env, capture_output=True, text=True,
                                  stdin=subprocess.DEVNULL, timeout=75)
        finally:
            server.shutdown()
            thread.join()
        if server.posts:
            raise RuntimeError("Unexpected POST")
        return {"exit": task.returncode, "get": server.paths,
                "plugin_timeout": "No plugins were active" in task.stderr,
                "ids": [v for v in task.stdout.splitlines() if v.startswith("gatewaylab/")]}


if __name__ == "__main__":
    if sys.platform != "darwin" or os.uname().machine != "arm64" or len(sys.argv) != 3:
        raise SystemExit("macOS arm64 required. Pass the 2.6.7 and 2.7.0 binary paths in order.")
    for (version, digest), name in zip(VERSIONS.items(), sys.argv[1:], strict=True):
        binary = Path(name).resolve(strict=True)
        with binary.open("rb") as source:
            if hashlib.file_digest(source, "sha256").hexdigest() != digest:
                raise SystemExit("Unexpected executable for " + version)
        for test in ("ready", "slow", "missing", "ok"):
            print(version, test, json.dumps(run_case(binary, test)), flush=True)
