#!/usr/bin/env python3
"""Apple silicon macOS, Python 3.11+. Only the CLI under test needs to be downloaded.

Run from an empty scratch directory with python3 -I -B replay_omp.py ./omp-darwin-arm64.
A fresh home, working directory, local server and mock credential are used for each case.
The fixture always acknowledges chat POSTs, including those carrying invalid placeholders.
"""
import argparse
import hashlib
import json
import os
import secrets
import subprocess
import sys
import tempfile
import threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VERSION = "19.8.6"
SHA256 = "de4fa2003e334dcf82eaef09349a62117fb0d822e4d280b785dfa7560f52e26f"
PROVIDER = "desk"
MODEL = "claude-sonnet-4-6"
IMAGE = "fixture-picture-1"
VIDEO = "fixture-film-1"
VAR = "KUNAVO_API_KEY"
EXPRESSION = "{env:KUNAVO_API_KEY}"
MARKER = "PROMPT_MARKER_4831"
ACK = "LOCAL_FIXTURE_ACK"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def policy(port):
    # No fallback when sandbox-exec is absent or the policy fails to compile.
    return f"""(version 1)
(allow default)
(deny network*)
(allow network-outbound (remote ip "localhost:{int(port)}"))
(deny file-read* file-write*)
(allow file-read* (literal "/") (subpath "/System/Library") (subpath "/usr/lib")
  (subpath "/usr/share") (subpath "/private/var/db/timezone") (literal "/private/etc/localtime")
  (literal "/dev/random") (literal "/dev/urandom") (literal (param "CLI")))
(allow file-read* file-write* (subpath (param "DIR")) (literal "/dev/null"))
(allow file-read-metadata (literal "/dev") (literal "/tmp") (literal "/private")
  (literal "/private/tmp") (literal "/var"))
(deny process-exec)
(allow process-exec (literal (param "CLI")))
(deny signal)
(allow signal (target same-sandbox))
"""


def invoke(binary, directory, port, args, key):
    work, home, tmp = (directory / name for name in ("work", "home", "tmp"))
    for place in (work, home, tmp):
        place.mkdir(exist_ok=True)
    env = {
        "PATH": "/usr/bin:/bin", "HOME": str(home), "CFFIXED_USER_HOME": str(home),
        "TMPDIR": str(tmp), "TEMP": str(tmp), "TMP": str(tmp),
        "TERM": "dumb", "NO_COLOR": "1", "LC_ALL": "en_US.UTF-8", "CI": "1",
        "XDG_CONFIG_HOME": str(home / ".config"), "XDG_CACHE_HOME": str(home / ".cache"),
        "XDG_DATA_HOME": str(home / ".local/share"),
    }
    if key is not None:
        env[VAR] = key
    cmd = ["/usr/bin/sandbox-exec", "-D", "DIR=" + str(directory), "-D", "CLI=" + str(binary),
           "-p", policy(port), str(binary), *args]
    proc = subprocess.run(cmd, env=env, cwd=work, capture_output=True,
                          stdin=subprocess.DEVNULL, timeout=45)
    require(proc.returncode == 0, f"Sandboxed command failed with exit {proc.returncode}")
    return proc.stdout.decode("utf-8", "replace")


def write_config(directory, port, key_form, base, discovery):
    folder = directory / "home" / ".omp" / "agent"
    folder.mkdir(parents=True)
    key = VAR if key_form == "name" else repr(EXPRESSION)
    text = f"""providers:
  {PROVIDER}:
    baseUrl: http://127.0.0.1:{port}{base}
    api: openai-completions
    apiKey: {key}
"""
    if discovery:
        text += """    discovery:
      type: openai-models-list
"""
    else:
        text += f"""    models:
      - id: {MODEL}
        name: Local chat
        contextWindow: 128000
        maxTokens: 8192
"""
    (folder / "models.yml").write_text(text, encoding="utf-8")


def catalog():
    # Synthetic subset of the public schema. No generic modality fields.
    items = []
    for model, kind, route in ((MODEL, "text", "chat"), (IMAGE, "image", "image"),
                               (VIDEO, "video", "video")):
        item = {
            "id": model, "object": "model", "owned_by": "fixture",
            "name": "Local " + route, "kunavo": {
                "endpoint": route, "category": kind,
                "context_window": 128000 if route == "chat" else None,
                "max_output_tokens": 8192 if route == "chat" else None,
            },
        }
        if route == "chat":
            item["context_length"] = 128000
        items.append(item)
    return {"object": "list", "data": items}


def stream(model):
    frames = []
    for delta, reason in (({"role": "assistant", "content": ACK}, None), ({}, "stop")):
        packet = {
            "id": "chatcmpl-fixture", "object": "chat.completion.chunk",
            "model": model, "created": 1700000000,
            "choices": [{"index": 0, "delta": delta, "finish_reason": reason}],
        }
        frames.append("data: " + json.dumps(packet) + "\n\n")
    return ("".join(frames) + "data: [DONE]\n\n").encode()


@contextmanager
def loopback(token):
    posts, model_reads = [], []
    hits = {"Bearer " + token: "env_value", "Bearer " + VAR: "name_literal",
            "Bearer " + EXPRESSION: "expression_literal", None: "missing"}

    class LocalHandler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def respond(self, content_type, content):
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)

        def do_GET(self):
            if self.path in ("/models", "/v1/models"):
                model_reads.append(self.path)
                self.respond("application/json", json.dumps(catalog()).encode())
            else:
                self.send_error(404)

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            # Keep only the classification, never the credential or message content.
            posts.append({
                "marked": MARKER in json.dumps(body.get("messages", [])),
                "credential": hits.get(self.headers.get("Authorization"), "other"),
                "path": self.path.split("?", 1)[0],
                "model": body.get("model"), "stream": body.get("stream"),
            })
            self.respond("text/event-stream", stream(body.get("model", MODEL)))

    class Server(ThreadingHTTPServer):
        request_queue_size = 32

    with Server(("127.0.0.1", 0), LocalHandler) as server:
        worker = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.04},
                                  daemon=True)
        worker.start()
        try:
            yield server.server_port, posts, model_reads
        finally:
            server.shutdown()
            worker.join()


def case(binary, key_form="name", state="set", base="/v1", discovery=False, model=MODEL):
    token = "synthetic-" + secrets.token_hex(12)
    value = {"set": token, "empty": "", "unset": None}[state]
    if model is None:
        args = ["models", PROVIDER]
    else:
        args = [
            "--print", "--model", f"{PROVIDER}/{model}", "--no-session", "--no-tools",
            "--no-extensions", "--no-skills", "--no-rules", "--no-context-files",
            "--no-title", "--no-lsp", "--no-prewalk", "--system-prompt",
            "A local connectivity fixture.", "Reply to the replay marker " + MARKER + ".",
        ]
    with tempfile.TemporaryDirectory(dir=Path.cwd()) as scratch:
        with loopback(token) as (port, posts, reads):
            write_config(Path(scratch), port, key_form, base, discovery)
            text = invoke(binary, Path(scratch), port, args, value)
    source = "discovered" if discovery else "fixed"
    if discovery:
        require("/v1/models" in reads, "Missing discovery GET")
    if model is None:
        listed = [name for name in (MODEL, IMAGE, VIDEO) if name in text]
        expected = [MODEL, IMAGE, VIDEO] if discovery else [MODEL]
        require(listed == expected and f"{PROVIDER} ({len(expected)})" in text,
                f"Unexpected model list for {source}")
        require(not posts, "Listing unexpectedly sent a POST")
        return {"source": source, "command": "models desk", "listed": listed, "posts": 0}

    marked = [p for p in posts if p["marked"]]
    require(len(marked) == 1 and ACK in text, "Expected one marked prompt and the local reply")
    item = marked[0]
    expected = ("expression_literal" if key_form == "expression" else
                "env_value" if state == "set" else "name_literal")
    require(item["credential"] == expected, f"Unexpected credential class for {key_form}/{state}")
    require(item["model"] == model and item["path"] == base + "/chat/completions"
            and item["stream"] is True, "Unexpected model, request path, or stream flag")
    return {"source": source, "selector": PROVIDER + "/" + model,
            "api_key_form": key_form, "environment": state, "base_path": base or "/",
            "credential": item["credential"], "post_path": item["path"], "model": model,
            "stream": item["stream"], "marked_posts": len(marked),
            "other_posts": len(posts) - len(marked), "local_reply": True}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("binary", type=Path)
    ap.add_argument("--group", choices=["all", "api", "catalog"], default="all")
    cli = ap.parse_args()
    require(sys.platform == "darwin" and os.uname().machine == "arm64"
            and Path("/usr/bin/sandbox-exec").is_file(), "Apple silicon macOS with sandbox-exec required")
    binary = cli.binary.resolve(strict=True)
    with binary.open("rb") as f:
        require(hashlib.file_digest(f, "sha256").hexdigest() == SHA256,
                "Expected the unchanged v19.8.6 omp-darwin-arm64 asset")
    with tempfile.TemporaryDirectory(dir=Path.cwd()) as scratch, loopback("") as (port, _, _):
        banner = invoke(binary, Path(scratch), port, ["--version"], None)
        require(banner.strip() == "omp/" + VERSION, "Unexpected omp --version")
    out = {"version": VERSION, "platform": "darwin-arm64", "sha256": SHA256}
    if cli.group != "catalog":
        out["api_cases"] = [case(binary, form, state)
                            for form in ("name", "expression")
                            for state in ("set", "unset", "empty")]
        out["api_cases"].append(case(binary, base=""))
    if cli.group != "api":
        out["catalog_cases"] = [
            case(binary, model=None),
            case(binary, discovery=True, model=None),
            case(binary, discovery=True, model=IMAGE),
            case(binary, discovery=True, model=VIDEO),
        ]
    print(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
