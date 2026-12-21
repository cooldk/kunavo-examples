"""Compare client settings against a loopback fixture. macOS arm64, Python 3.11+."""

import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "opencode-protocols"))
from replay import VERSIONS, frames

MODEL = "claude-sonnet-4-6"
NAME = "KUNAVO_API_KEY"
MARK = "example-value-only"
REF = "{env:" + NAME + "}"


def classify(header):
    return {
        None: "no-header",
        "Bearer": "blank",
        "Bearer " + MARK: "value",
        "Bearer " + NAME: "literal-name",
        "Bearer " + REF: "literal-template",
    }.get(header, "other")


class Receive(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        if self.path not in {"/v1/chat/completions", "/chat/completions"}:
            return self.send_error(404)
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if body.get("model") != MODEL or body.get("stream") is not True:
            return self.send_error(400)
        self.server.flags.append(classify(self.headers.get("Authorization")))
        self.server.path = self.path
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for frame in frames(MODEL, False):
            self.wfile.write(("data: " + json.dumps(frame) + "\n\n").encode())
        self.wfile.write(b"data: [DONE]\n\n")


def run(cli, root, server, style, setting, state, prefix="/v1"):
    with tempfile.TemporaryDirectory(dir=root) as work:
        base = Path(work)
        for name in ("home", "tmp", "work", "config/opencode", "cache", "data", "state"):
            (base / name).mkdir(parents=True)
        env = {
            "HOME": str(base / "home"),
            "TMPDIR": str(base / "tmp"),
            "PATH": "/usr/bin:/bin",
            "XDG_CONFIG_HOME": str(base / "config"),
            "XDG_CACHE_HOME": str(base / "cache"),
            "XDG_DATA_HOME": str(base / "data"),
            "XDG_STATE_HOME": str(base / "state"),
            "TERM": "dumb",
            "NO_COLOR": "1",
            "LANG": "en_US.UTF-8",
        }
        if state != "unset":
            env[NAME] = MARK if state == "set" else ""
        for name in (
            "MODELS_FETCH",
            "AUTOUPDATE",
            "DEFAULT_PLUGINS",
            "CLAUDE_CODE",
            "EXTERNAL_SKILLS",
            "SHARE",
            "LSP_DOWNLOAD",
            "MOTD",
        ):
            env["OPENCODE_DISABLE_" + name] = "1"
        address = f"http://127.0.0.1:{server.server_port}{prefix}"
        options = {"baseURL": address, "apiKey": setting}
        models = {MODEL: {"name": "Fixture", "limit": {"context": 200000, "output": 64000}}}
        if style == "provider":
            provider = {
                "name": "Desk",
                "npm": "@ai-sdk/openai-compatible",
                "options": options,
                "models": models,
            }
        else:
            provider = {
                "name": "Desk",
                "package": "@opencode/ai/providers/openai-compatible",
                "settings": options,
                "models": models,
            }
        config = {style: {"desk": provider}}
        (base / "config/opencode/opencode.json").write_text(json.dumps(config))
        cmd = [
            "/usr/bin/sandbox-exec",
            "-D",
            "ROOT=" + str(root),
            "-f",
            HERE.parent / "opencode-protocols" / "loopback.sb",
            cli,
            "run",
            "--standalone",
            "--model",
            "desk/" + MODEL,
            "--format",
            "json",
            "--title",
            "Local test",
            "--",
            "UNIT_PING",
        ]
        server.flags = []
        res = subprocess.run(
            check=False,
            args=cmd,
            env=env,
            cwd=base / "work",
            stdin=subprocess.DEVNULL,
            text=True,
            capture_output=True,
            timeout=48,
        )
        if (
            res.returncode
            or "fixture OK" not in res.stdout
            or len(server.flags) != 1
            or "other" in server.flags
        ):
            raise RuntimeError(f"Unexpected fixture response for {style} in the {state} case")
        return {
            "config": style,
            "setting": "name" if setting == NAME else "template",
            "env": state,
            "path": server.path,
            "model": MODEL,
            "requests": server.flags,
            "success": "fixture OK" in res.stdout,
        }


def main():
    if len(sys.argv) != 2 or sys.platform != "darwin" or sys.version_info < (3, 11):
        raise SystemExit(
            "Use python3 opencode_probe.py /path/to/opencode on macOS with Python 3.11+"
        )
    with (
        tempfile.TemporaryDirectory() as tmp,
        ThreadingHTTPServer(("127.0.0.1", 0), Receive) as server,
    ):
        root = Path(tmp).resolve()
        cli = root / "opencode"
        shutil.copyfile(sys.argv[1], cli)
        with cli.open("rb") as src:
            digest = hashlib.file_digest(src, "sha256").hexdigest()
        if VERSIONS.get(digest) != "opencode v2.6.6":
            raise SystemExit("Expected @opencode/cli-darwin-arm64@2.6.6.")
        cli.chmod(0o700)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            for style in ("provider", "providers"):
                for state in ("set", "empty", "unset"):
                    for setting in (NAME, REF):
                        print(json.dumps(run(cli, root, server, style, setting, state)), flush=True)
                print(json.dumps(run(cli, root, server, style, REF, "set", "")), flush=True)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
