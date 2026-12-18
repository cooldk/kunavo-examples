"""Observe parent and child request headers in a throwaway OpenCode profile."""
import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PROFILE = Path(__file__).resolve().parents[1] / "opencode-protocols" / "loopback.sb"
VERSIONS = {
    "7f488b3f084de90a638785b3116d5e05449a584694aa81c9a757da49139857c1": "1.18.10",
    "caf965f08f58574a79a9b5b579856d1cf443e8ed55d310e3529ddd5ae8cf5698": "1.19.6",
    "99a61f3dac81fe531319c2f9212927d53d52d69cf7d70993a1aed650a9587bae": "2.6.3",
}
HEADERS = ("x-session-id", "x-parent-session-id", "x-opencode-session-id",
           "x-opencode-parent-session-id")
ROUTE = "vllm-sr/auto"


def config(port, native):
    settings = {"baseURL": f"http://127.0.0.1:{port}/v1", "apiKey": "{env:VLLM_SR_API_KEY}"}
    limit = {"context": 131072, "output": 32000}
    if native:
        provider = {"package": "@opencode/ai/providers/openai-compatible", "settings": settings,
                    "models": {"auto": {"modelID": ROUTE, "limit": limit}}}
    else:
        provider = {"npm": "@ai-sdk/openai-compatible", "options": settings,
                    "models": {"auto": {"id": ROUTE, "limit": limit}}}
    return {"providers" if native else "provider": {"vllm-sr": provider}, "model": ROUTE}


class Gateway(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        size = int(self.headers.get("Content-Length", "0"))
        if (self.path != "/v1/chat/completions" or not 0 < size <= 4_000_000 or
                self.headers.get("Authorization") != "Bearer fixture-only"):
            self.send_error(400)
            return
        body = json.loads(self.rfile.read(size))
        if body.get("model") != ROUTE or not body.get("stream"):
            self.send_error(400)
            return
        names = {t["function"]["name"] for t in body.get("tools", [])}
        role = "auxiliary"
        with self.server.lock:
            tool = None
            if "task" in names or "subagent" in names:
                if not self.server.launched:
                    self.server.launched = True
                    tool = "task" if "task" in names else "subagent"
                    role = "parent"
                else:
                    role = "continuation"
            elif names:
                # The explore agent has read tools but no delegation tool in these builds.
                role = "explore"
            if role in ("parent", "explore"):
                self.server.observed.append((role, [self.headers.get(k) for k in HEADERS]))

        delta = {"role": "assistant", "content": "OK"}
        if tool:
            args = {"description": "Exercise a child session", "prompt": "Reply OK. No tools.",
                    "agent" if tool == "subagent" else "subagent_type": "explore"}
            fn = {"name": tool, "arguments": json.dumps(args)}
            delta = {"role": "assistant", "tool_calls": [
                {"index": 0, "id": "call_example", "type": "function", "function": fn}]}
        chunks = [
            {"choices": [{"index": 0, "delta": delta, "finish_reason": None}]},
            {"choices": [{"index": 0, "delta": {}, "finish_reason": "tool_calls" if tool else "stop"}]},
            {"choices": [], "usage": {"prompt_tokens": 20, "completion_tokens": 3, "total_tokens": 23}},
        ]
        meta = {"object": "chat.completion.chunk", "id": "chatcmpl-local", "created": 1700000000, "model": ROUTE}
        data = "".join("data: " + json.dumps({**meta, **c}) + "\n\n" for c in chunks)
        payload = (data + "data: [DONE]\n\n").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def summarize(observed):
    if [role for role, _ in observed] != ["parent", "explore"]:
        raise ValueError("Expected one parent and one explore request")
    aliases = {None: "-"}
    rows = {}
    for role, values in observed:
        rows[role] = [aliases.setdefault(x, chr(64 + len(aliases))) for x in values]
    return rows


def run(source, native, root):
    binary = root / "opencode"
    shutil.copyfile(source, binary)
    with binary.open("rb") as f:
        version = VERSIONS.get(hashlib.file_digest(f, "sha256").hexdigest())
    if not version or (native and not version.startswith("2.")):
        raise ValueError("Unknown binary or incompatible config")
    binary.chmod(0o700)
    for sub in ["home", "work", "config/opencode", "data", "state", "tmp", "cache"]:
        (root / sub).mkdir(parents=True)
    env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
               LANG="en_US.UTF-8", TERM="dumb", NO_COLOR="1", VLLM_SR_API_KEY="fixture-only",
               NO_PROXY="localhost,127.0.0.1", ALL_PROXY="http://127.0.0.1:9")
    for key in ("CONFIG", "DATA", "STATE", "CACHE"):
        env[f"XDG_{key}_HOME"] = str(root / key.lower())
    for key in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE",
                "EXTERNAL_SKILLS", "SHARE", "LSP_DOWNLOAD", "MOTD"):
        env["OPENCODE_DISABLE_" + key] = "1"
    with ThreadingHTTPServer(("127.0.0.1", 0), Gateway) as http:
        http.observed, http.lock, http.launched = [], threading.Lock(), False
        cfg = config(http.server_port, native)
        (root / "config/opencode/opencode.json").write_text(json.dumps(cfg))
        t = threading.Thread(target=http.serve_forever, daemon=True)
        t.start()
        try:
            subprocess.run(["/usr/bin/sandbox-exec", "-D", f"ROOT={root}", "-f", PROFILE,
                            binary, "run", "--model", ROUTE, "Output OK"],
                           env=env, cwd=root / "work", stdin=subprocess.DEVNULL,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=60)
        finally:
            http.shutdown()
            t.join()
        return dict(version=version, config="v2" if native else "v1", **summarize(http.observed))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    parser.add_argument("--native-v2", action="store_true")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir="/tmp") as temp:
        print(json.dumps(run(args.binary, args.native_v2, Path(temp).resolve())))
