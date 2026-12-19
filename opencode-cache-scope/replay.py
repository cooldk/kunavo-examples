"""Measure cache_control placement in OpenCode 2.6.4 using only a local HTTP fixture."""
import argparse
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
PIN = "e0b1bf9d9ff274667f11b3041672dd6ecde25e3ddd6dab2b178c3e7cdfb88593"
MODELS = ("claude-sonnet-4-6", "gpt-5.5")
POLICY = {"compatibility": {"cacheFormat": "anthropic"}}
PROMPT = "Output OK"
KEY = "fixture-only"


def settings(scope, port):
    provider = {
        "package": "@opencode/ai/providers/openai-compatible",
        "settings": {"baseURL": f"http://127.0.0.1:{port}/v1", "apiKey": KEY},
        "models": {name: {} for name in MODELS},
    }
    if scope == "model":
        provider["models"][MODELS[0]].update(POLICY)
    elif scope == "provider":
        provider.update(POLICY)
    elif scope != "default":
        raise ValueError(scope)
    return {"providers": {"desk": provider}}


def markers(value, path=()):
    if isinstance(value, list):
        for index, item in enumerate(value):
            yield from markers(item, (*path, index))
    if isinstance(value, dict):
        for key, item in value.items():
            if key == "cache_control":
                if not isinstance(item, dict) or item.get("type") != "ephemeral":
                    raise ValueError("Unexpected cache marker")
                yield path
            yield from markers(item, (*path, key))


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != "/v1/chat/completions":
            return self.send_error(404)
        if self.headers.get_all("Authorization") != ["Bearer " + KEY]:
            return self.send_error(401)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4 * 1024 * 1024:
                return self.send_error(413)
            data = json.loads(self.rfile.read(length))
            if (not isinstance(data, dict) or data.get("stream") is not True
                    or data.get("model") not in MODELS or PROMPT not in json.dumps(data.get("messages"))):
                return self.send_error(400)
            locations = list(markers(data))
        except ValueError:
            return self.send_error(400)
        self.server.calls.append((data["model"], locations))
        base = dict(id="chatcmpl-test", object="chat.completion.chunk", created=1700000000, model=data["model"])
        events = [
            dict(base, choices=[dict(index=0, delta=dict(role="assistant", content="fixture OK"), finish_reason=None)]),
            dict(base, choices=[dict(index=0, delta={}, finish_reason="stop")]),
            dict(base, choices=[], usage=dict(prompt_tokens=7, completion_tokens=3, total_tokens=10)),
        ]
        payload = ("".join("data: " + json.dumps(item) + "\n\n" for item in events) + "data: [DONE]\n\n").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def run(binary, root, server, scope, model):
    cli = root / "opencode"
    shutil.copyfile(binary, cli)
    with cli.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != PIN:
            raise SystemExit("Expected the macOS arm64 binary from @opencode/cli-darwin-arm64@2.6.4")
    cli.chmod(0o700)
    env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
               TERM="dumb", NO_COLOR="1", LANG="en_US.UTF-8")
    for kind in ("config", "cache", "data", "state"):
        env[f"XDG_{kind.upper()}_HOME"] = str(root / kind)
    for flag in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE", "EXTERNAL_SKILLS",
                 "SHARE", "LSP_DOWNLOAD", "MOTD"):
        env["OPENCODE_DISABLE_" + flag] = "1"
    for name in ("home", "tmp", "work", "config/opencode", "cache", "data", "state"):
        (root / name).mkdir(parents=True)
    config = settings(scope, server.server_port)
    (root / "config/opencode/opencode.json").write_text(json.dumps(config))
    server.calls = []
    command = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root),
               "-f", HERE.parent / "opencode-protocols/loopback.sb", cli,
               "run", "--model", "desk/" + model, "--title", "Cache check", PROMPT]
    result = subprocess.run(command, cwd=root / "work", env=env, timeout=45, stdin=subprocess.DEVNULL,
                            capture_output=True, check=True, text=True)
    if len(server.calls) != 1 or server.calls[0][0] != model or "fixture OK" not in result.stdout + result.stderr:
        raise SystemExit(f"Unexpected request count, model or reply in {scope}/{model}")
    locations = server.calls[0][1]
    counts = [sum(path[:1] == (key,) for path in locations) for key in ("messages", "tools")]
    expected = scope == "provider" or (scope == "model" and model == MODELS[0])
    print(scope, model, *counts, len(locations), flush=True)
    if counts != ([3, 1] if expected else [0, 0]) or sum(counts) != len(locations):
        raise SystemExit(f"Unexpected cache marker placement in {scope}/{model}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    args = parser.parse_args()
    if sys.version_info < (3, 11) or sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise SystemExit("Run on macOS arm64 with sandbox-exec and Python 3.11 or newer")
    print("scope model messages tools total")
    with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for scope in ("default", "model", "provider"):
                for model in MODELS:
                    with tempfile.TemporaryDirectory(dir="/private/tmp") as tmp:
                        run(args.binary.resolve(), Path(tmp), server, scope, model)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
