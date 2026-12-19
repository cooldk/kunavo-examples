"""Compare OpenCode v2.6.4 summary requests on a private loopback server."""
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

from ceiling import ceiling

HERE = Path(__file__).resolve().parent
POLICY = HERE.parent / "opencode-protocols" / "loopback.sb"
EXPECTED = "e0b1bf9d9ff274667f11b3041672dd6ecde25e3ddd6dab2b178c3e7cdfb88593"
KEY = "fixture-only"


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        calls = self.server.calls
        if (self.path != "/v1/chat/completions" or len(calls) >= 5
                or self.headers.get("Authorization") != "Bearer " + KEY):
            self.send_error(400)
            return

        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        last = str(data["messages"][-1]["content"])
        model = data["model"]
        if model not in ("demo-chat", "demo-other") or not data.get("stream"):
            self.send_error(400)
            return
        summary = "structured summary" in last or "summary template" in last
        calls.append((model, "summary" if summary else "chat"))
        n = self.server.prompt_tokens if len(calls) == 1 else 42
        usage = dict(prompt_tokens=n, prompt_tokens_details={"cached_tokens": n - 3},
                     completion_tokens=3, total_tokens=n + 3)
        base = dict(id=f"chatcmpl-mock{len(calls)}", object="chat.completion.chunk",
                    created=1797600000, model=model)
        answer = "## Objective\nReply once to the user." if summary else "UNIT_LOCAL_OK"
        delta = dict(role="assistant", content=answer)
        chunks = [
            dict(base, choices=[dict(index=0, delta=delta, finish_reason=None)]),
            dict(base, choices=[dict(index=0, delta={}, finish_reason="stop")]),
            dict(base, choices=[], usage=usage),
        ]
        frames = "".join("data: " + json.dumps(c) + "\n\n" for c in chunks)
        payload = (frames + "data: [DONE]\n\n").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def limits(window):
    return dict(limit=dict(context=1_050_000, input=window, output=128_000))


def run(binary, server, buffer, n, auto, first, second):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        cli = root / "opencode"
        shutil.copyfile(binary, cli)
        with cli.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != EXPECTED:
                raise SystemExit("Expected @opencode/cli-darwin-arm64@2.6.4 package/bin/opencode")
        cli.chmod(0o700)
        for folder in ("work", "home", "tmp", "config/opencode", "cache", "data", "state"):
            (root / folder).mkdir(parents=True)
        env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
                   XDG_CONFIG_HOME=str(root / "config"), XDG_CACHE_HOME=str(root / "cache"),
                   XDG_DATA_HOME=str(root / "data"), XDG_STATE_HOME=str(root / "state"),
                   TERM="dumb", NO_COLOR="1", LANG="en_US.UTF-8",
                   ALL_PROXY="http://127.0.0.1:9", NO_PROXY="127.0.0.1,localhost")
        for name in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE",
                     "EXTERNAL_SKILLS", "SHARE", "LSP_DOWNLOAD", "MOTD"):
            env["OPENCODE_DISABLE_" + name] = "1"

        policy = dict(auto=auto, background=False)
        if buffer is not None:
            policy["buffer"] = buffer
        models = {"demo-chat": limits(first)}
        if second:
            models["demo-other"] = limits(second)
        provider = dict(package="@opencode/ai/providers/openai-compatible",
                        settings=dict(baseURL=f"http://127.0.0.1:{server.server_port}/v1", apiKey=KEY),
                        models=models)
        config = dict(providers={"desk": provider}, compaction=policy)
        (root / "config/opencode/opencode.json").write_text(json.dumps(config))
        server.calls = []
        server.prompt_tokens = n
        cmd = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-f", str(POLICY),
               str(cli), "run", "--standalone", "--format", "json"]
        next_model = "demo-other" if second else "demo-chat"
        for i, (model, args) in enumerate([
            ("demo-chat", ["--title", "Local trace", "First"]),
            (next_model, ["--continue", "Next"]),
        ]):
            result = subprocess.run(cmd + ["--model", "desk/" + model] + args,
                                    cwd=root / "work", env=env, timeout=50, capture_output=True,
                                    text=True, stdin=subprocess.DEVNULL)
            if result.returncode or "UNIT_LOCAL_OK" not in result.stdout:
                raise RuntimeError(f"Local conversation failed on turn {i + 1}")
            if i == 0:
                events = [json.loads(line) for line in result.stdout.splitlines() if line]
                tokens = [event["part"]["tokens"] for event in events
                          if event.get("part", {}).get("type") == "step-finish"]
                if (len(tokens) != 1 or tokens[0]["input"] != 3
                        or tokens[0]["cache"]["read"] != n - 3 or tokens[0]["output"] != 3):
                    raise RuntimeError("Missing synthetic usage")
        if server.calls[0] != ("demo-chat", "chat") or server.calls[-1] != (next_model, "chat"):
            raise RuntimeError("Unexpected model on chat request")
        if any(call != (next_model, "summary") for call in server.calls[1:-1]):
            raise RuntimeError("Unexpected intermediate request")
        return len(server.calls) - 2


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    parser.add_argument("--all", action="store_true", help="include switch and boundary checks")
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file() or not POLICY.is_file():
        raise SystemExit("Requires macOS, sandbox-exec and this repository's loopback.sb")
    with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            cases = json.loads((HERE / "cases.json").read_text())
            print("buffer auto first next prompt trigger summaries", flush=True)
            for option, n, enabled, window, switch, expected in (cases if args.all else cases[:3]):
                actual = run(args.binary, server, option, n, enabled, window, switch)
                trigger = ceiling(switch or window, option) if enabled else "-"
                print(option, int(enabled), window, switch or "-", n, trigger, actual, flush=True)
                if actual != expected:
                    raise SystemExit("Summary count changed")
        finally:
            server.shutdown()
