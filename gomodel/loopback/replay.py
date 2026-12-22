"""OpenCode → GoModel → mock chat stream. See README for the loopback-only Go build."""
import hashlib
import http.client
import json
import os
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
HOST = "127.0.0.1"
OPEN_CODE = {
    "2acaa978bed7935411026d2bc7ccb99ba8cf3630f630bfffc6243ecced20b8d7",  # 2.6.1
    "6cf372013e95085a93ebfad70addd126c32fa7c4792d3c933021fb38f158756f",  # 2.6.6
}
GO_MODEL = "15fe047d1b264f2b8ccbc2277f82cdb25936c29752f861b33e68899d671a485d"
HAIKU = "claude-haiku-4-5"
SONNET = "claude-sonnet-4-6"
PATH = "/v1/chat/completions"


def require(condition, problem):
    if not condition:
        raise SystemExit(problem)


def prepare(root, name, source, expected):
    for d in ("home", "tmp", "work", "config/opencode", "cache", "data", "state"):
        (root / d).mkdir(parents=True)
    require(Path(source).is_file(), "Expected a path to the " + name + " executable")
    exe = root / name
    shutil.copyfile(source, exe)
    with exe.open("rb") as f:
        allowed = expected if isinstance(expected, set) else {expected}
        require(hashlib.file_digest(f, "sha256").hexdigest() in allowed,
                "Unexpected " + name + " binary. See README for exact build instructions.")
    exe.chmod(0o700)
    command = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-D", "PROGRAM=" + str(exe),
               "-f", HERE / "loopback.sb", exe]
    env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
               XDG_CONFIG_HOME=str(root / "config"), XDG_CACHE_HOME=str(root / "cache"),
               XDG_DATA_HOME=str(root / "data"), XDG_STATE_HOME=str(root / "state"),
               LANG="en_US.UTF-8", NO_COLOR="1", TERM="dumb")
    return command, root / "work", env


@contextmanager
def start(app, *args, capture=True):
    command, cwd, env = app
    proc = subprocess.Popen([*command, *args], cwd=cwd, env=env, start_new_session=True,
                            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL, text=True)
    try:
        yield proc
    finally:
        if proc.poll() is None:
            try:
                os.killpg(proc.pid, signal.SIGTERM)
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
        if proc.stdout:
            proc.stdout.close()


def run(app, *args):
    with start(app, *args) as proc:
        out, _ = proc.communicate(timeout=25)
        return proc.returncode, out


def models(port, key):
    conn = http.client.HTTPConnection(HOST, port, timeout=2)
    try:
        conn.request("GET", "/v1/models", headers={"Authorization": "Bearer " + key})
        resp = conn.getresponse()
        return resp.status, resp.read()
    finally:
        conn.close()


def ready(proc, port, key):
    for _ in range(100):
        require(proc.poll() is None, "GoModel stopped before startup completed")
        try:
            status, data = models(port, key)
        except ConnectionRefusedError:
            time.sleep(0.1)
            continue
        require(status == 200 and {m["id"] for m in json.loads(data)["data"]} ==
                {"kunavo/" + HAIKU, "kunavo/" + SONNET}, "Unexpected GoModel catalog")
        return
    raise SystemExit("GoModel did not start in time")


class Upstream(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.server.calls.append(("GET", self.path))
        self.send_error(404)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        if not 0 < length <= 4_000_000:
            return self.send_error(400)
        raw = self.rfile.read(length)
        obj = json.loads(raw)
        auth = self.headers.get_all("Authorization") == ["Bearer " + self.server.token]
        leak = self.server.key in str(self.headers) or self.server.key.encode() in raw
        model = obj.get("model")
        self.server.calls.append((self.path, model, obj.get("stream"), auth, leak))
        if not auth or leak or self.path != PATH or model not in (HAIKU, SONNET) or obj.get("stream") is not True:
            return self.send_error(400)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        base = dict(id="chatcmpl-test", object="chat.completion.chunk", created=1700000000, model=model)
        for delta, reason in [({"role": "assistant", "content": "local "}, None),
                              ({"content": "reply"}, None), ({}, "stop")]:
            self.frame(dict(base, choices=[dict(index=0, delta=delta, finish_reason=reason)]))
        self.frame(dict(base, choices=[], usage=dict(prompt_tokens=7, completion_tokens=3, total_tokens=10)))
        self.wfile.write(b"data: [DONE]\n\n")

    def frame(self, obj):
        self.wfile.write(("data: " + json.dumps(obj) + "\n\n").encode())
        self.wfile.flush()


def configure(gateway, client, server, port):
    _, cwd, env = gateway
    env.update(PORT=str(port), GOMODEL_MASTER_KEY=server.key, KUNAVO_TOKEN=server.token,
               GOMODEL_OFFLINE="true", GOMODEL_VERSION_CHECK_ENABLED="false",
               LOGGING_ENABLED="false", ADMIN_ENDPOINTS_ENABLED="false",
               ADMIN_UI_ENABLED="false", METRICS_ENABLED="false",
               SQLITE_PATH=str(cwd / "test.db"), MODEL_LIST_URL=str(cwd / "catalog.json"))
    (cwd / "catalog.json").write_text("{}")
    (cwd / "config.yaml").write_text(f"""providers:
  kunavo:
    type: openai
    base_url: "http://{HOST}:{server.server_port}/v1"
    api_key: "${{env:KUNAVO_TOKEN}}"
    models_mode: allowlist
    models:
      - {HAIKU}
      - {SONNET}
""")
    _, cwd, env = client
    env.update(GOMODEL_KEY=server.key, OPENCODE_DISABLE_MODELS_FETCH="1",
               OPENCODE_DISABLE_AUTOUPDATE="1", OPENCODE_DISABLE_LSP_DOWNLOAD="1",
               OPENCODE_DISABLE_DEFAULT_PLUGINS="1", OPENCODE_DISABLE_CLAUDE_CODE="1",
               OPENCODE_DISABLE_EXTERNAL_SKILLS="1", OPENCODE_DISABLE_SHARE="1",
               OPENCODE_DISABLE_MOTD="1")
    provider = {"package": "@opencode/ai/providers/openai-compatible",
                "settings": {"baseURL": f"http://{HOST}:{port}/v1", "apiKey": "{env:GOMODEL_KEY}"},
                "models": {"quick": {"modelID": "kunavo/" + HAIKU}, "kunavo/" + SONNET: {},
                           "missing": {}, "media": {"modelID": "kunavo/nano-banana"}}}
    (cwd / "opencode.json").write_text(json.dumps({"providers": {"gomodel": provider}}))


def check(client, server):
    status, listing = run(client, "models", "--standalone")
    expected = {"gomodel/quick", "gomodel/kunavo/" + SONNET, "gomodel/missing", "gomodel/media"}
    require(status == 0 and not server.calls
            and {s for s in listing.splitlines() if s.startswith("gomodel/")} == expected,
            "Missing OpenCode selectors")
    bad_key = (*client[:2], {**client[2], "GOMODEL_KEY": secrets.token_hex(32)})
    cases = [(client, "quick", HAIKU, None),
             (client, "kunavo/" + SONNET, SONNET, None),
             (client, "missing", None, "provider.invalid-request"),
             (client, "media", None, "provider.invalid-request"),
             (client, "absent", None, "provider.no-route"),
             (bad_key, "quick", None, "provider.auth")]
    for app, key, model, failure in cases:
        selector = "gomodel/" + key
        server.calls.clear()
        status, output = run(app, "run", "--standalone", "--format", "json", "--model",
                             selector, "--title", "Offline check", "Reply once.")
        events = [json.loads(line) for line in output.splitlines() if line.strip()]
        errors = [e["error"]["type"] for e in events if e["type"] == "error"]
        if failure:
            require(status != 0 and not server.calls and errors == [failure],
                    "Unexpected negative control for " + selector)
            print(selector, "(wrong key)" if app is bad_key else "(control)", "=>", failure, "0 upstream requests")
            continue
        parts = [e["part"] for e in events if "part" in e]
        text = "".join(p["text"] for p in parts if p["type"] == "text")
        usage = [(p["tokens"]["input"], p["tokens"]["output"]) for p in parts
                 if p["type"] == "step-finish" and p["reason"] == "stop"]
        require(status == 0 and not errors and server.calls == [(PATH, model, True, True, False)]
                and text == "local reply" and usage == [(7, 3)], "Unexpected chat for " + selector)
        print(selector, "=> POST", PATH, model, "SSE 7+3")


def replay(root, listener, source_opencode, source_gomodel):
    client = prepare(root / "client", "opencode", source_opencode, OPEN_CODE)
    gateway = prepare(root / "gateway", "gomodel", source_gomodel, GO_MODEL)
    listener.calls = []
    listener.key, listener.token = secrets.token_hex(32), secrets.token_hex(32)
    with socket.socket() as sock:
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
    configure(gateway, client, listener, port)
    with start(gateway, capture=False) as proc:
        ready(proc, port, listener.key)
        require(models(port, secrets.token_hex(32))[0] == 401 and not listener.calls,
                "Expected a local catalog and a 401 for an invalid client key")
        print("GoModel: 2 allowed IDs, wrong key rejected (401), 0 catalog calls upstream")
        check(client, listener)


def main():
    if (len(sys.argv) != 3 or sys.version_info < (3, 11) or sys.platform != "darwin"
            or os.uname().machine != "arm64" or not Path("/usr/bin/sandbox-exec").is_file()):
        raise SystemExit("On Apple silicon macOS with sandbox-exec and Python 3.11+, "
                         "run: python3 -I replay.py /path/to/opencode /path/to/gomodel-loopback")
    with tempfile.TemporaryDirectory(dir="/private/tmp") as work:
        with ThreadingHTTPServer((HOST, 0), Upstream) as upstream:
            thread = threading.Thread(target=upstream.serve_forever, daemon=True)
            thread.start()
            try:
                replay(Path(work), upstream, sys.argv[1], sys.argv[2])
            finally:
                upstream.shutdown()
                thread.join()


def interrupted(signum, frame):
    raise SystemExit(128 + signum)


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, interrupted)
    signal.signal(signal.SIGHUP, interrupted)
    main()
