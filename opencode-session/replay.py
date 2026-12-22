"""Observe the history sent by four continued or independent OpenCode turns."""
import argparse
import csv
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

POLICY = Path(__file__).resolve().parent.parent / "opencode-protocols" / "loopback.sb"
SHA256 = {
    "6cf372013e95085a93ebfad70addd126c32fa7c4792d3c933021fb38f158756f",
    "c9590fb67689521185e5f7d640c34ac40a7bde4a4cd5bc11aefb5c73d78e2edc",
}
KEY = "fixture-only"
TURNS = range(1, 5)


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        size = int(self.headers.get("Content-Length", "0"))
        if (self.path != "/v1/chat/completions" or not 0 < size <= 2_000_000
                or self.headers.get("Authorization") != "Bearer " + KEY):
            return self.send_error(400)
        data = json.loads(self.rfile.read(size))
        n = self.server.turn
        if data["model"] != "demo-chat" or not data.get("stream"):
            return self.send_error(400)

        # Keep only synthetic markers and their roles. Ignore all system text.
        markers = []
        for message in data["messages"]:
            role = message["role"]
            if role in ("user", "assistant"):
                for marker in re.findall(r"FIXTURE_([UA][1-4])\b", json.dumps(message["content"])):
                    markers.append((role, marker))
        self.server.calls.append(markers)
        base = dict(id=f"chatcmpl-demo{n}", object="chat.completion.chunk",
                    created=1797600000, model="demo-chat")
        answer = dict(role="assistant", content=f"FIXTURE_A{n}")
        chunks = [dict(base, choices=[dict(index=0, delta=delta, finish_reason=stop)])
                  for delta, stop in [(answer, None), ({}, "stop")]]
        body = "".join("data: " + json.dumps(c) + "\n\n" for c in chunks)
        payload = (body + "data: [DONE]\n\n").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def run(binary, server, mode, writer):
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory).resolve()
        cli = root / "opencode"
        shutil.copyfile(binary, cli)
        with cli.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() not in SHA256:
                raise SystemExit("Expected @opencode/cli-darwin-arm64 2.6.6 or 2.6.7 package/bin/opencode")
        cli.chmod(0o700)
        for name in ("work", "home", "tmp", "config/opencode", "data", "cache", "state"):
            (root / name).mkdir(parents=True)
        env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
                   XDG_CONFIG_HOME=str(root / "config"), XDG_DATA_HOME=str(root / "data"),
                   XDG_CACHE_HOME=str(root / "cache"), XDG_STATE_HOME=str(root / "state"),
                   NO_COLOR="1", TERM="dumb", LANG="en_US.UTF-8",
                   ALL_PROXY="http://127.0.0.1:9", NO_PROXY="127.0.0.1,localhost")
        for name in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE",
                     "EXTERNAL_SKILLS", "SHARE", "LSP_DOWNLOAD", "MOTD"):
            env["OPENCODE_DISABLE_" + name] = "1"

        provider = dict(package="@opencode/ai/providers/openai-compatible",
                        settings=dict(baseURL=f"http://127.0.0.1:{server.server_port}/v1", apiKey=KEY),
                        models={"demo-chat": {"limit": {"context": 200000, "output": 4096}}})
        config = dict(providers={"desk": provider}, compaction=dict(auto=False, background=False))
        (root / "config/opencode/opencode.json").write_text(json.dumps(config))
        cmd = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-f", str(POLICY),
               str(cli), "run", "--standalone", "--model", "desk/demo-chat", "--format", "json"]
        sessions = set()
        for turn in TURNS:
            continuing = mode == "continue" and turn > 1
            args = ["--continue"] if continuing else ["--title", "Local trace"]
            server.turn, server.calls = turn, []
            res = subprocess.run(cmd + args + ["--", f"FIXTURE_U{turn}"], cwd=root / "work",
                                 env=env, capture_output=True, text=True, timeout=50,
                                 stdin=subprocess.DEVNULL)
            if res.returncode or f"FIXTURE_A{turn}" not in res.stdout or len(server.calls) != 1:
                raise RuntimeError(f"{mode} turn {turn}: expected one completed local chat")
            ids = {json.loads(s).get("sessionID") for s in res.stdout.splitlines() if s}
            ids.discard(None)
            if len(ids) != 1 or bool(ids & sessions) != continuing:
                raise RuntimeError(f"{mode} turn {turn}: unexpected session identity")
            sessions.update(ids)
            history = range(1, turn) if continuing else ()
            expected = [marker for i in history for marker in [("user", f"U{i}"), ("assistant", f"A{i}")]]
            expected.append(("user", f"U{turn}"))
            actual = server.calls[0]
            if actual != expected:
                raise RuntimeError(f"{mode} turn {turn}: unexpected marker sequence {actual}")
            users = sum(role == "user" for role, _ in actual)
            writer.writerow((mode, turn, users - 1, len(actual) - users, 1, len(actual),
                             " ".join(marker for _, marker in actual)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file() or not POLICY.is_file():
        raise SystemExit("Requires macOS, sandbox-exec and the sibling opencode-protocols/loopback.sb")
    with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            out = csv.writer(sys.stdout, lineterminator="\n")
            out.writerow(("mode", "turn", "prior_user", "prior_assistant", "new_user", "total", "order"))
            for case in ("continue", "fresh"):
                run(args.binary, server, case, out)
        finally:
            server.shutdown()
