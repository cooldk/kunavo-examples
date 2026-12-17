"""Replay three requests from the verified OpenCode v2.6.0 or v2.6.1 macOS arm64 executable."""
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
VERSIONS = {
    "d516ae82077d172528c8fd9e5cdc916c56f94122f45d1b46dce0fa20f3522c66": "opencode v2.6.0",
    "2acaa978bed7935411026d2bc7ccb99ba8cf3630f630bfffc6243ecced20b8d7": "opencode v2.6.1",
}
KEY = "fixture-only"
SONNET = "claude-sonnet-4-6"
EXPECTED = [
    (SONNET, SONNET, "/v1/chat/completions", "bearer"),
    ("sonnet-messages", SONNET, "/v1/messages", "x-api-key"),
    ("gpt-6-2-sol", "gpt-6-2-sol", "/v1/chat/completions", "bearer"),
]


def frames(model, messages):
    if messages:
        start = dict(id="msg_test", model=model, type="message", role="assistant", content=[],
                     stop_reason=None, stop_sequence=None, usage=dict(input_tokens=7, output_tokens=0))
        yield dict(type="message_start", message=start)
        yield dict(type="content_block_start", index=0, content_block=dict(type="text", text=""))
        yield dict(type="content_block_delta", index=0, delta=dict(type="text_delta", text="fixture OK"))
        yield dict(type="content_block_stop", index=0)
        yield dict(type="message_delta", delta=dict(stop_reason="end_turn", stop_sequence=None),
                   usage=dict(output_tokens=3))
        yield dict(type="message_stop")
    else:
        base = dict(id="chatcmpl-test", object="chat.completion.chunk", created=1700000000, model=model)
        yield dict(base, choices=[dict(index=0, finish_reason=None,
                                        delta=dict(role="assistant", content="fixture OK"))])
        yield dict(base, choices=[dict(index=0, finish_reason="stop", delta={})])
        yield dict(base, choices=[], usage=dict(prompt_tokens=7, completion_tokens=3, total_tokens=10))


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        bearer = self.headers.get("Authorization") == "Bearer " + KEY
        api_key = self.headers.get("x-api-key") == KEY
        if not body.get("stream") or bearer == api_key:
            return self.send_error(400)
        self.server.calls.append((body["model"], self.path, "bearer" if bearer else "x-api-key"))
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        messages = self.path == "/v1/messages"
        for event in frames(body["model"], messages):
            if messages:
                self.wfile.write(("event: " + event["type"] + "\n").encode())
            self.wfile.write(("data: " + json.dumps(event) + "\n\n").encode())
        if not messages:
            self.wfile.write(b"data: [DONE]\n\n")


def check(binary, root, server):
    cli = root / "opencode"
    shutil.copyfile(binary, cli)
    with cli.open("rb") as source:
        version = VERSIONS.get(hashlib.file_digest(source, "sha256").hexdigest())
    if version is None:
        raise SystemExit("Use the extracted opencode-darwin-arm64.zip executable from v2.6.0 or v2.6.1")
    cli.chmod(0o700)
    env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
               XDG_CONFIG_HOME=str(root / "config"), XDG_CACHE_HOME=str(root / "cache"),
               XDG_DATA_HOME=str(root / "data"), XDG_STATE_HOME=str(root / "state"),
               TERM="dumb", NO_COLOR="1", LANG="en_US.UTF-8", KUNAVO_API_KEY=KEY,
               OPENCODE_DISABLE_MODELS_FETCH="1", OPENCODE_DISABLE_AUTOUPDATE="1",
               OPENCODE_DISABLE_DEFAULT_PLUGINS="1", OPENCODE_DISABLE_CLAUDE_CODE="1",
               OPENCODE_DISABLE_EXTERNAL_SKILLS="1", OPENCODE_DISABLE_SHARE="1")
    for name in ("home", "tmp", "work", "config/opencode", "cache", "data", "state"):
        (root / name).mkdir(parents=True)
    command = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root),
               "-f", HERE / "loopback.sb", cli]

    def run(*args):
        return subprocess.run([*command, *args], cwd=root / "work", env=env, timeout=30,
                              check=True, text=True, stdout=subprocess.PIPE).stdout

    if run("--version").strip() != version:
        raise SystemExit("This replay expects " + version)
    configured = json.loads((HERE / "opencode.json").read_text())
    configured["providers"]["kunavo"]["settings"] = {"baseURL": f"http://127.0.0.1:{server.server_port}/v1"}
    (root / "config/opencode/opencode.json").write_text(json.dumps(configured))
    models = set(run("models", "--standalone").splitlines())
    for name, model, path, auth in EXPECTED:
        selector = "kunavo/" + name
        if selector not in models:
            raise SystemExit("Unknown model " + selector)
        server.calls = []
        output = run("run", "--standalone", "--format", "json", "--model", selector,
                     "--title", "Protocol check", "Reply once.")
        parts = [json.loads(line)["part"] for line in output.splitlines() if line.strip()]
        text = "".join(p["text"] for p in parts if p["type"] == "text")
        usage = [p["tokens"] for p in parts if p["type"] == "step-finish" and p["reason"] == "stop"]
        if server.calls != [(model, path, auth)] or text != "fixture OK" or len(usage) != 1:
            raise SystemExit("Unexpected request or reply for " + selector)
        if (usage[0]["input"], usage[0]["output"]) != (7, 3):
            raise SystemExit("Usage mismatch for " + selector)
        print(selector, "=>", path, auth, model, "7+3")


def main():
    if sys.version_info < (3, 11):
        raise SystemExit("Use Python 3.11 or newer")
    if len(sys.argv) != 2 or sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise SystemExit("Usage on macOS with sandbox-exec: python3 replay.py /path/to/opencode")
    with tempfile.TemporaryDirectory(dir="/private/tmp") as tmp:
        with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
            server.calls = []
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                check(Path(sys.argv[1]).resolve(), Path(tmp), server)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    main()
