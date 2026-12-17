"""Distinguish two local 404s through a real Codex CLI and a GoModel loopback build."""
import json
import secrets
import socket
import signal
import platform
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from replay import GO_MODEL, HOST, models, prepare, require, start

CODEX = "195ace4100a634a9df39147f493e730e666b5bd87795f3c9f3251d8542400424"
MODEL = "gpt-5-6-sol"
QUALIFIED = "kunavo/" + MODEL
TEXT = "FIXTURE_OK"


def stream():
    """One synthetic final answer, no calls or executable commands."""
    item = dict(id="msg_local", type="message", role="assistant", status="completed",
                content=[dict(type="output_text", text=TEXT, annotations=[])])
    base = dict(id="resp_local", object="response", created_at=int(time.time()), model=MODEL)
    part = dict(item_id=item["id"], output_index=0, content_index=0)
    frames = [
        ("response.created", dict(response=dict(**base, status="in_progress", output=[]))),
        ("response.output_item.added", dict(output_index=0, item={**item, "content": [], "status": "in_progress"})),
        ("response.content_part.added", dict(**part, part=dict(type="output_text", text="", annotations=[]))),
        ("response.output_text.delta", dict(**part, delta=TEXT)),
        ("response.output_text.done", dict(**part, text=TEXT)),
        ("response.content_part.done", dict(**part, part=item["content"][0])),
        ("response.output_item.done", dict(output_index=0, item=item)),
        ("response.completed", dict(response=dict(**base, status="completed", output=[item],
                                                   usage=dict(input_tokens=6, output_tokens=3, total_tokens=9)))),
    ]
    for i, (event, value) in enumerate(frames):
        payload = json.dumps(dict(type=event, sequence_number=i, **value))
        yield f"event: {event}\ndata: {payload}\n\n"


class Responses(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Keep headers and request bodies out of logs.

    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        data = json.loads(raw)
        valid = (self.path == "/v1/responses" and data.get("stream") is True
                 and data.get("model") == MODEL
                 and self.headers.get_all("Authorization") == ["Bearer " + self.server.provider]
                 and self.server.client.encode() not in raw + self.headers.as_bytes()
                 and self.server.provider.encode() not in raw)
        self.server.calls.append(valid)
        if not valid:
            self.send_error(400)
            return
        body = "".join(stream()).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def check(root, executable, upstream, port, case, model, prefix, error):
    cmd, work, env = prepare(root / case, "codex", executable, CODEX)
    home = work.parent / "config"
    env.update(CODEX_HOME=str(home), GOMODEL_KEY=secrets.token_hex(24) if case == "wrong_key" else upstream.client)
    (home / "config.toml").write_text(f'''model = "{model}"
model_provider = "fixture"
check_for_update_on_startup = false

[model_providers.fixture]
name = "Loopback"
base_url = "http://{HOST}:{port}{prefix}"
env_key = "GOMODEL_KEY"
wire_api = "responses"
request_max_retries = 0
stream_max_retries = 0

[analytics]
enabled = false
''')
    upstream.calls.clear()
    result = subprocess.run([*cmd, "exec", "--ephemeral", "--skip-git-repo-check", "--sandbox", "read-only",
                             "--color", "never", "-o", "answer.txt", f"Return {TEXT} without using tools."],
                            cwd=work, env=env, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=30)
    if error is None:
        require(result.returncode == 0 and (work / "answer.txt").read_text().strip() == TEXT, case + " failed")
        require(upstream.calls == [True], "Unexpected upstream call or credential")
    else:
        require(result.returncode != 0 and all(word in result.stderr for word in error), case + " error mismatch")
        require(not upstream.calls, case + " unexpectedly reached the upstream")
    print(f"PASS {case}: {error[0] if error else TEXT}, upstream POSTs = {len(upstream.calls)}")


def replay(root, gateway, cli, upstream):
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
    app = prepare(root / "gateway", "gomodel", gateway, GO_MODEL)
    _, work, env = app
    (work / "metadata.json").write_text("{}")
    (work / "config.yaml").write_text(f'''server:
  port: "{port}"
providers:
  kunavo:
    type: openai
    api_key: "${{env:KUNAVO_TOKEN}}"
    base_url: "http://{HOST}:{upstream.server_port}/v1"
    models_mode: allowlist
    models:
      - {MODEL}
''')
    env.update(PORT=str(port), GOMODEL_MASTER_KEY=upstream.client, KUNAVO_TOKEN=upstream.provider,
               GOMODEL_OFFLINE="true", GOMODEL_VERSION_CHECK_ENABLED="false", ADMIN_ENDPOINTS_ENABLED="false",
               ADMIN_UI_ENABLED="false", METRICS_ENABLED="false", LOGGING_ENABLED="false",
               SQLITE_PATH=str(work / "state.sqlite"), MODEL_LIST_URL=str(work / "metadata.json"))
    with start(app, capture=False) as proc:
        for _ in range(100):
            require(proc.poll() is None, "Gateway stopped during startup")
            try:
                code, data = models(port, upstream.client)
                require(code == 200 and [m["id"] for m in json.loads(data)["data"]] == [QUALIFIED],
                        "Unexpected gateway model list")
                break
            except ConnectionRefusedError:
                time.sleep(0.1)
        else:
            raise SystemExit("Gateway startup timed out")
        cases = [
            ("qualified", QUALIFIED, "/v1", None),
            ("bare_single_provider", MODEL, "/v1", None),
            ("wrong_key", QUALIFIED, "/v1", ("401", "invalid master key")),
            ("missing_v1", QUALIFIED, "", ("404", "unknown API endpoint")),
            ("unknown_model", "kunavo/no-such-model", "/v1", ("404", "unsupported model")),
        ]
        for label, model, prefix, error in cases:
            # Discard each temporary CLI installation before copying the next one.
            with tempfile.TemporaryDirectory(dir=root) as directory:
                check(Path(directory), cli, upstream, port, label, model, prefix, error)


def main():
    require(sys.platform == "darwin" and len(sys.argv) == 3 and sys.version_info >= (3, 11)
            and platform.machine() == "arm64" and Path("/usr/bin/sandbox-exec").is_file(),
            "Apple silicon macOS with sandbox-exec and Python 3.11+, use python3 -B codex.py GOMODEL CODEX")
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    with ThreadingHTTPServer((HOST, 0), Responses) as server, tempfile.TemporaryDirectory(dir="/tmp") as tmp:
        server.client, server.provider = secrets.token_hex(24), secrets.token_hex(24)
        server.calls = []
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            replay(Path(tmp).resolve(), sys.argv[1], sys.argv[2], server)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
