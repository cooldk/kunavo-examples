"""Observe the macOS arm64 Fabric CLI against a disposable local catalog."""
import argparse
import hashlib
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading

HERE = Path(__file__).resolve().parent
PIN = "2a7a1f31d41513d8eed7b8c0aae37c41343385eb3e1fca2934c16804fe500391"
KEY = "fixture-only"
ROWS = [
    ("fixture-alpha", "chat"),
    ("fixture-paint", "image"),
    ("fixture-movie", "video"),
    ("fixture-sound", "music"),
    ("fixture-unknown", None),
    ("fixture-zulu", "chat"),
]


def catalog(rows):
    data = []
    for model, kind in rows:
        item = dict(id=model, object="model", owned_by="fixture")
        if kind is not None:
            item["kunavo"] = {"endpoint": kind}
        data.append(item)
    return {"object": "list", "data": data}


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data):
        payload = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def accepted(self, endpoint):
        return self.path == endpoint and self.headers.get("Authorization") == "Bearer " + KEY

    def do_GET(self):
        if not self.accepted("/v1/models"):
            return self.send_error(400)
        self.server.calls.append("GET /v1/models")
        self.reply(catalog(self.server.rows))

    def do_POST(self):
        if not self.accepted("/v1/chat/completions"):
            return self.send_error(400)
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 512_000:
            return self.send_error(400)
        request = json.loads(self.rfile.read(length))
        if request.get("model") != "fixture-alpha" or request.get("stream"):
            return self.send_error(400)
        self.server.calls.append("POST /v1/chat/completions model=fixture-alpha")
        self.reply(dict(id="chatcmpl-fixture", object="chat.completion", model="fixture-alpha",
                        choices=[dict(index=0, finish_reason="stop",
                                      message=dict(role="assistant", content="SYNTHETIC_OK"))],
                        usage=dict(prompt_tokens=12, completion_tokens=2, total_tokens=14)))


def verify(root, path, server):
    cli = root / "fabric"
    shutil.copyfile(path, cli)
    with cli.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != PIN:
            raise SystemExit("Use the unmodified Darwin arm64 executable from Fabric v1.4.620.")
    cli.chmod(0o700)
    home = root / "home"
    config = home / ".config" / "fabric"
    config.mkdir(parents=True)
    (config / ".env").touch()
    (root / "tmp").mkdir()
    env = dict(KUNAVO_API_KEY=KEY,
               KUNAVO_API_BASE_URL=f"http://127.0.0.1:{server.server_port}/v1",
               HOME=str(home), XDG_CONFIG_HOME=str(home / ".config"),
               TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin", LANG="en_US.UTF-8",
               NO_PROXY="localhost,127.0.0.1")

    def invoke(*args, prompt=""):
        server.calls = []
        cmd = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-f", HERE / "loopback.sb", cli]
        command = subprocess.run(cmd + list(args), cwd=root, env=env, capture_output=True,
                                 input=prompt, text=True, timeout=25, check=True)
        return command.stdout.strip()

    if invoke("--version") != "1.4.620":
        raise RuntimeError("Version check failed")
    server.rows = ROWS
    listing = invoke("--listmodels")
    names = sorted(re.findall(r"Kunavo\|([^\s]+)", listing))
    if names != ["fixture-alpha", "fixture-zulu"] or server.calls != ["GET /v1/models"]:
        raise RuntimeError("Unexpected model list or discovery request")
    print("6 rows ->", ", ".join(names))
    reply = invoke("--vendor", "Kunavo", "--model", "fixture-alpha", prompt="A local check.\n")
    expected = ["GET /v1/models", "POST /v1/chat/completions model=fixture-alpha"]
    if reply != "SYNTHETIC_OK" or server.calls != expected:
        raise RuntimeError("Unexpected route, model or response")
    print(*expected, reply, sep="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise SystemExit("This replay requires macOS with sandbox-exec.")
    with tempfile.TemporaryDirectory() as tmp, ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            verify(Path(tmp).resolve(), args.executable, server)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
