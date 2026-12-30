"""Inspect OpenCode 2.7.0 ACP on macOS arm64. No model prompts, real keys or external services."""

import hashlib
import json
import os
import queue
import signal
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PROFILE = """
(version 1)
(allow default)
(deny network* file-write* process-exec signal)
(deny file-read* (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp")
                 (subpath "/private/var/folders") (subpath "/Library/Keychains")
                 (subpath "/private/etc/ssh") (subpath "/Library/Application Support/OpenCode"))
(allow signal (target same-sandbox))
(allow file-read-metadata)
(allow file-read* (literal (param "CLI")))
(allow process-exec (literal (param "CLI")))
(allow file-read* file-write* (subpath (param "ROOT")) (literal "/dev/null"))
"""

LOOPBACK = """
(allow network-bind (local ip "localhost:*"))
(allow network-inbound (local ip "localhost:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny network-outbound (remote ip "localhost:9"))
"""


def milliseconds():
    return round(time.monotonic() * 1000)


class Endpoint(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        self.server.posts += 1
        self.send_error(405)

    def do_GET(self):
        if self.path != "/v1/models":
            self.send_error(404)
            return
        begin = milliseconds()
        time.sleep(self.server.pause / 1000)
        data = json.dumps(
            {
                "object": "list",
                "data": [{"id": "probe-id", "object": "model", "owned_by": "mock"}],
            }
        ).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
        self.server.calls.append([begin, milliseconds()])


def probe(binary, pause):
    with (
        tempfile.TemporaryDirectory(dir="/tmp") as folder,
        ThreadingHTTPServer(("127.0.0.1", 0), Endpoint) as server,
    ):
        server.pause = pause
        server.calls = []
        server.posts = 0
        thread = threading.Thread(
            target=server.serve_forever, args=(0.05,), daemon=True
        )
        thread.start()
        home = Path(folder).resolve()
        env = {
            "PATH": os.defpath,
            "NO_COLOR": "1",
            "LANG": "en_US.UTF-8",
            "ALL_PROXY": "http://127.0.0.1:9",
            "NO_PROXY": "127.0.0.1,localhost",
        }
        for key in (
            "HOME",
            "TMPDIR",
            "XDG_CONFIG_HOME",
            "XDG_DATA_HOME",
            "XDG_CACHE_HOME",
            "XDG_STATE_HOME",
        ):
            (home / key).mkdir()
            env[key] = str(home / key)
        for option in [
            "MODELS_FETCH",
            "AUTOUPDATE",
            "DEFAULT_PLUGINS",
            "CLAUDE_CODE",
            "EXTERNAL_SKILLS",
            "SHARE",
            "LSP_DOWNLOAD",
            "MOTD",
        ]:
            env["OPENCODE_DISABLE_" + option] = "1"
        work = home / "work"
        work.mkdir()
        config = {
            "name": "Gateway Lab",
            "package": "@opencode/ai/providers/openai-compatible/responses",
            "settings": {
                "baseURL": f"http://127.0.0.1:{server.server_port}/v1",
                "apiKey": "fixture-only",
            },
            "discovery": {"format": "openai"},
        }
        (work / "opencode.json").write_text(
            json.dumps({"providers": {"gatewaylab": config}})
        )
        cmd = [
            "/usr/bin/sandbox-exec",
            "-D",
            f"ROOT={home}",
            "-D",
            f"CLI={binary}",
            "-p",
            PROFILE + LOOPBACK,
            str(binary),
            "acp",
        ]
        events = queue.Queue()
        log = home / "acp.log"
        with log.open("wb") as err:
            proc = subprocess.Popen(
                cmd,
                env=env,
                cwd=work,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=err,
                start_new_session=True,
            )

        def receive():
            for line in proc.stdout:
                if not line.startswith(b"{"):
                    events.put((milliseconds(), None))
                    break
                events.put((milliseconds(), json.loads(line)))
            events.put((milliseconds(), None))

        reader = threading.Thread(target=receive, daemon=True)
        reader.start()

        def send(i, m, p):
            msg = {"jsonrpc": "2.0", "id": i, "method": m, "params": p}
            proc.stdin.write(json.dumps(msg).encode() + b"\n")
            proc.stdin.flush()

        try:
            send(1, "initialize", {"protocolVersion": 1, "clientCapabilities": {}})
            before = milliseconds()
            seq = []
            limit = before + 40000
            while milliseconds() < limit:
                try:
                    when, event = events.get(
                        timeout=max(0, (limit - milliseconds()) / 1000)
                    )
                except queue.Empty:
                    break
                if event is None:
                    raise RuntimeError("Unexpected ACP output or shutdown")
                if "error" in event:
                    raise RuntimeError("ACP error response")
                if event.get("id") == 1:
                    before = milliseconds()
                    send(2, "session/new", {"cwd": str(work), "mcpServers": []})
                if event.get("id") == 2:
                    value = event["result"]
                    kind = "initial"
                    limit = when + 2200
                elif event.get("method") == "session/update":
                    value = event["params"]["update"]
                    kind = value.get("sessionUpdate")
                else:
                    continue
                if kind not in ("initial", "config_option_update"):
                    continue
                opts = [
                    o
                    for o in value.get("configOptions", [])
                    if o.get("category") == "model" or o.get("id") == "model"
                ]
                if len(opts) != 1:
                    continue
                ids = [item["value"] for item in opts[0]["options"]]
                seq.append(
                    {
                        "ms": when - before,
                        "event": kind,
                        "size": len(ids),
                        "found": "gatewaylab/probe-id" in ids,
                    }
                )
            if (
                server.posts
                or len(server.calls) != 1
                or not seq
                or seq[0]["event"] != "initial"
            ):
                raise RuntimeError(
                    "Expected one models request, one initial snapshot and no POST"
                )
            start, finish = server.calls[0]
            return {
                "delay": pause,
                "get_ms": start - before,
                "sent_ms": finish - before,
                "events": seq,
            }
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=2)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGTERM)
                proc.wait(timeout=5)
            server.shutdown()
            thread.join()
            reader.join(3)


if __name__ == "__main__":
    if sys.platform != "darwin" or os.uname().machine != "arm64" or len(sys.argv) < 2:
        raise SystemExit(
            "Pass a macOS arm64 OpenCode 2.7.0 binary and optional delays in ms"
        )
    binary = Path(sys.argv[1]).resolve(strict=True)
    with binary.open("rb") as f:
        if (
            hashlib.file_digest(f, "sha256").hexdigest()
            != "78c50eaf4820dfbd04fb4124aef1102abc80e794a6534ee14fec4a29e1f0c830"
        ):
            raise SystemExit("Expected OpenCode 2.7.0 macOS arm64")
    for ms in sys.argv[2:] or [0, 270, 500, 740] * 3:
        if not 0 <= int(ms) <= 1000:
            raise SystemExit("Delay must be from 0 to 1000 ms")
        print(json.dumps(probe(binary, int(ms))), flush=True)
