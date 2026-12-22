"""Count separate chat and title requests in a disposable OpenCode profile."""
import argparse
import csv
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

POLICY = Path(__file__).resolve().with_name("loopback.sb")
VERSIONS = {
    "c9590fb67689521185e5f7d640c34ac40a7bde4a4cd5bc11aefb5c73d78e2edc": "2.6.7",
}
TOKEN = "fixture-only"
PROMPT = "local-check-39"


class Server(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        size = int(self.headers.get("Content-Length", 0))
        if (self.path != "/v1/chat/completions" or not 0 < size <= 2000000
                or self.headers.get("Authorization") != "Bearer " + TOKEN):
            return self.send_error(400)
        body = self.rfile.read(size)
        req = json.loads(body)
        if req.get("model") not in ("demo-chat", "demo-title"):
            return self.send_error(400)
        # Keep both flags on this handler. The two POSTs can overlap.
        is_title = b"reply with only the title" in body.lower()
        self.server.calls.append((is_title, PROMPT.encode() in body))
        base = dict(id="chatcmpl-local", created=1710000000, model=req["model"])
        message = dict(role="assistant", content="FIXTURE_OK")
        usage = dict(prompt_tokens=20, completion_tokens=3, total_tokens=23)
        if req.get("stream"):
            items = [dict(delta=message, finish_reason=None), dict(delta={}, finish_reason="stop")]
            rows = [dict(base, object="chat.completion.chunk", choices=[dict(index=0, **x)]) for x in items]
            rows.append(dict(base, object="chat.completion.chunk", choices=[], usage=usage))
            data = ("".join("data: " + json.dumps(x) + "\n\n" for x in rows) + "data: [DONE]\n\n").encode()
            mime = "text/event-stream"
        else:
            item = dict(index=0, message=message, finish_reason="stop")
            data = json.dumps(dict(base, choices=[item], usage=usage, object="chat.completion")).encode()
            mime = "application/json"
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def check(server, binary, setting, valid, named):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        cli = root / "opencode"
        shutil.copyfile(binary, cli)
        with cli.open("rb") as src:
            version = VERSIONS.get(hashlib.file_digest(src, "sha256").hexdigest())
        if not version:
            raise SystemExit("Expected a tested Apple silicon executable. See titles.md.")
        cli.chmod(0o700)
        for name in ("work", "tmp", "home", "config/opencode", "cache", "state", "data"):
            (root / name).mkdir(parents=True)
        env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
                   XDG_CONFIG_HOME=str(root / "config"), XDG_CACHE_HOME=str(root / "cache"),
                   XDG_DATA_HOME=str(root / "data"), XDG_STATE_HOME=str(root / "state"),
                   NO_COLOR="1", TERM="dumb", LANG="en_US.UTF-8",
                   ALL_PROXY="http://127.0.0.1:9", NO_PROXY="127.0.0.1,localhost")
        for name in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE",
                     "EXTERNAL_SKILLS", "SHARE", "LSP_DOWNLOAD", "MOTD"):
            env["OPENCODE_DISABLE_" + name] = "1"
        provider = dict(package="@opencode/ai/providers/openai-compatible",
                        settings=dict(baseURL=f"http://127.0.0.1:{server.server_port}/v1", apiKey=TOKEN),
                        models={"demo-chat": {"name": "Chat"}, "demo-title": {"name": "Title"}})
        config = dict(providers={"desk": provider})
        if setting == "small":
            config["small_model"] = "desk/demo-title"
        if setting == "agent":
            config["agents"] = {"title": {"model": "desk/demo-title"}}
        (root / "config/opencode/opencode.json").write_text(json.dumps(config))
        selected = "desk/demo-chat" if valid else "desk/missing"
        cmd = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-f", str(POLICY),
               str(cli), "run", "--model", selected]
        if named:
            cmd.extend(["--title", "Local demo"])
        server.calls = []
        p = subprocess.run([*cmd, PROMPT], cwd=root / "work", env=env, timeout=60,
                           stdin=subprocess.DEVNULL, capture_output=True, text=True)
        if (p.returncode != (0 if valid else 1)
                or ("FIXTURE_OK" if valid else "Model unavailable:") not in p.stdout + p.stderr):
            raise RuntimeError(f"Unexpected CLI result for {setting}, {selected}, named={named}")
        title = sum(flag for flag, _ in server.calls)
        carried = sum(flag and marker for flag, marker in server.calls)
        return version, setting, selected, int(named), p.returncode, len(server.calls) - title, title, carried


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("binary", type=Path)
    args = ap.parse_args()
    if sys.platform != "darwin" or not POLICY.is_file() or not Path("/usr/bin/sandbox-exec").exists():
        raise SystemExit("Use the sibling loopback policy on macOS.")
    with ThreadingHTTPServer(("127.0.0.1", 0), Server) as http:
        threading.Thread(target=http.serve_forever, daemon=True).start()
        try:
            output = csv.writer(sys.stdout, lineterminator="\n")
            output.writerow(("version", "setting", "selector", "named", "exit", "chat", "title", "title_had_prompt"))
            for mode in ("small", "agent", "auto"):
                for explicit in (False, True):
                    for exists in (False, True):
                        output.writerow(check(http, args.binary, mode, exists, explicit))
                        sys.stdout.flush()
        finally:
            http.shutdown()
