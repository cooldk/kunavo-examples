"""Replay three or all 40 requests from the verified OpenCode v2.6.0, v2.6.1, v2.6.3, v2.6.4, v2.6.6 or v2.6.7 macOS arm64 executable."""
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
VERSIONS = {
    "c9590fb67689521185e5f7d640c34ac40a7bde4a4cd5bc11aefb5c73d78e2edc": "opencode v2.6.7",
    "6cf372013e95085a93ebfad70addd126c32fa7c4792d3c933021fb38f158756f": "opencode v2.6.6",
    "e0b1bf9d9ff274667f11b3041672dd6ecde25e3ddd6dab2b178c3e7cdfb88593": "opencode v2.6.4",
    "d516ae82077d172528c8fd9e5cdc916c56f94122f45d1b46dce0fa20f3522c66": "opencode v2.6.0",
    "2acaa978bed7935411026d2bc7ccb99ba8cf3630f630bfffc6243ecced20b8d7": "opencode v2.6.1",
    "99a61f3dac81fe531319c2f9212927d53d52d69cf7d70993a1aed650a9587bae": "opencode v2.6.3",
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


def response_frames(model):
    item = dict(id="msg_test", type="message", role="assistant", status="completed",
                content=[dict(type="output_text", text="fixture OK", annotations=[])])
    base = dict(id="resp_test", object="response", created_at=1700000000, model=model,
                instructions=None, error=None, incomplete_details=None, metadata={},
                tools=[], tool_choice="auto", parallel_tool_calls=False)
    usage = dict(input_tokens=7, output_tokens=3, total_tokens=10,
                 input_tokens_details=dict(cached_tokens=0), output_tokens_details=dict(reasoning_tokens=0))
    done = dict(base, status="completed", output=[item], usage=usage)
    part = dict(item_id=item["id"], output_index=0, content_index=0)
    events = [
        ("response.created", dict(response=dict(base, status="in_progress", output=[]))),
        ("response.output_item.added", dict(output_index=0, item=dict(item, content=[], status="in_progress"))),
        ("response.content_part.added", dict(part, part=dict(type="output_text", text="", annotations=[]))),
        ("response.output_text.delta", dict(part, delta="fixture OK", logprobs=[])),
        ("response.output_text.done", dict(part, text="fixture OK", logprobs=[])),
        ("response.content_part.done", dict(part, part=item["content"][0])),
        ("response.output_item.done", dict(output_index=0, item=item)),
        ("response.completed", dict(response=done)),
    ]
    for index, (name, data) in enumerate(events):
        yield dict(data, type=name, sequence_number=index)


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path not in {"/v1/chat/completions", "/v1/messages", "/v1/responses"}:
            return self.send_error(404)
        auth = self.headers.get_all("Authorization", [])
        keys = self.headers.get_all("x-api-key", [])
        bearer = auth == ["Bearer " + KEY] and not keys
        api_key = keys == [KEY] and not auth
        messages = self.path == "/v1/messages"
        responses = self.path == "/v1/responses"
        if not (api_key if messages else bearer):
            return self.send_error(401)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 4 * 1024 * 1024:
                return self.send_error(413)
            body = json.loads(self.rfile.read(length))
        except ValueError:
            return self.send_error(400)
        if not isinstance(body, dict) or body.get("stream") is not True or not body.get("model"):
            return self.send_error(400)
        if ("input" in body, "messages" in body) != (responses, not responses):
            return self.send_error(400)
        self.server.calls.append((body["model"], self.path, "bearer" if bearer else "x-api-key"))
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        events = response_frames(body["model"]) if responses else frames(body["model"], messages)
        for event in events:
            if messages or responses:
                self.wfile.write(("event: " + event["type"] + "\n").encode())
            self.wfile.write(("data: " + json.dumps(event) + "\n\n").encode())
        if not (messages or responses):
            self.wfile.write(b"data: [DONE]\n\n")


def checks(full):
    if not full:
        yield json.loads((HERE / "opencode.json").read_text()), EXPECTED
        return

    traces = HERE.parent / "docs/opencode/traces.mjs"
    if not traces.is_file():
        raise SystemExit("For --all, keep docs/opencode/traces.mjs beside the opencode-protocols directory in the repository.")
    _, marker, array = traces.read_text(encoding="utf-8").partition("export const models =")
    if not marker:
        raise SystemExit("Expected the model array from docs/opencode/traces.mjs")
    models = json.loads(array.strip().removesuffix(";"))
    auth = {"Authorization": "bearer", "x-api-key": "x-api-key"}
    adapters = {
        "/v1/messages": ("Messages", "@opencode/ai/providers/anthropic-compatible"),
        "/v1/responses": ("Responses", "@opencode/ai/providers/openai-compatible/responses"),
    }
    defaults, paired, aliases = [], [], {}
    for model in models:
        upstream = model["id"]
        name, path, header = model["default"]
        defaults.append((name, upstream, path, auth[header]))
        if "alias" in model:
            name, path, header = model["alias"]
            paired.append((name, upstream, path, auth[header]))
            protocol, package = adapters[path]
            aliases[name] = {"modelID": upstream, "name": f"{upstream} ({protocol})", "package": package}
    if len(defaults) != 23 or len(paired) != 17 or len({r[0] for r in defaults + paired}) != 40:
        raise SystemExit("Expected 23 built-in selectors and 17 distinct aliases")
    yield {"providers": {"kunavo": {}}}, defaults
    yield {"providers": {"kunavo": {"models": aliases}}}, paired


def check(binary, root, server, full=False):
    cli = root / "opencode"
    shutil.copyfile(binary, cli)
    with cli.open("rb") as source:
        version = VERSIONS.get(hashlib.file_digest(source, "sha256").hexdigest())
    if version is None:
        raise SystemExit("Use an approved OpenCode macOS arm64 binary from v2.6.0, v2.6.1, v2.6.3, v2.6.4, v2.6.6 or v2.6.7")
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
                              check=True, text=True, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE).stdout

    if run("--version").strip() != version:
        raise SystemExit("This replay expects " + version)
    listed = set()
    for configured, cases in checks(full):
        url = f"http://127.0.0.1:{server.server_port}/v1"
        configured["providers"]["kunavo"]["settings"] = {"baseURL": url}
        (root / "config/opencode/opencode.json").write_text(json.dumps(configured))
        models = set(run("models", "--standalone").splitlines())
        listed.update("kunavo/" + case[0] for case in cases)
        if full and listed != {m for m in models if m.startswith("kunavo/")}:
            raise SystemExit("Bundled Kunavo selectors differ from the recorded comparison")
        for name, model, path, auth in cases:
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="verify all 40 routes in the comparison")
    parser.add_argument("binary", type=Path, help="path to the extracted macOS arm64 opencode executable")
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise SystemExit("Use macOS with sandbox-exec")
    with tempfile.TemporaryDirectory(dir="/private/tmp") as tmp:
        with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
            server.calls = []
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                check(args.binary.resolve(), Path(tmp), server, args.all)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    main()
