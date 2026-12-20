"""Check whether a pinned OpenCode CLI sends the fixture or a text warning."""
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

from replay import HERE, VERSIONS, KEY, frames


def blank_pdf():
    data = bytearray(b"%PDF-1.4\n")
    offsets = []
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /Resources << >> /MediaBox [0 0 32 32] >>",
    ]
    for i, text in enumerate(objects, 1):
        offsets.append(len(data))
        data.extend(f"{i} 0 obj\n{text}\nendobj\n".encode())
    start = len(data)
    data.extend(b"xref\n0 4\n0000000000 65535 f \n")
    for offset in offsets:
        data.extend(f"{offset:010d} 00000 n \n".encode())
    data.extend(f"trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n".encode())
    return bytes(data)


class Receiver(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        if self.path != "/v1/chat/completions" or self.headers.get("Authorization") != "Bearer " + KEY:
            return self.send_error(400)
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= 2_000_000:
            return self.send_error(400)
        request = json.loads(self.rfile.read(length))
        user_parts = json.dumps([m for m in request["messages"] if m.get("role") == "user"])
        if not request.get("stream") or "UNIT_PING" not in user_parts:
            return self.send_error(400)
        # Keep only routing information. Never write a prompt or a data URL to the output.
        warning = bool(re.search(r"does not support|cannot read|unsupported|not supported", user_parts, re.I))
        self.server.calls.append((request["model"], "data:image/png;base64," in user_parts,
                                  "data:application/pdf;base64," in user_parts, warning))
        chunks = "".join("data: " + json.dumps(event) + "\n\n" for event in frames(request["model"], False))
        payload = (chunks + "data: [DONE]\n\n").encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


def check(server, binary, catalog, ids, mode, kind):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        cli = root / "opencode"
        shutil.copyfile(binary, cli)
        with cli.open("rb") as src:
            digest = hashlib.file_digest(src, "sha256").hexdigest()
        if VERSIONS.get(digest) not in ("opencode v2.6.4", "opencode v2.6.6"):
            raise SystemExit("Expected the verified macOS arm64 OpenCode v2.6.4 or v2.6.6 binary.")
        cli.chmod(0o700)
        for folder in ("work", "home", "tmp", "config/opencode", "cache", "data", "state"):
            (root / folder).mkdir(parents=True)
        env = dict(HOME=str(root / "home"), TMPDIR=str(root / "tmp"), PATH="/usr/bin:/bin",
                   XDG_CONFIG_HOME=str(root / "config"), XDG_CACHE_HOME=str(root / "cache"),
                   XDG_DATA_HOME=str(root / "data"), XDG_STATE_HOME=str(root / "state"),
                   TERM="dumb", NO_COLOR="1", LANG="en_US.UTF-8", KUNAVO_API_KEY=KEY,
                   ALL_PROXY="http://127.0.0.1:9", NO_PROXY="127.0.0.1,localhost")
        for name in ("MODELS_FETCH", "AUTOUPDATE", "DEFAULT_PLUGINS", "CLAUDE_CODE",
                     "EXTERNAL_SKILLS", "SHARE", "LSP_DOWNLOAD", "MOTD"):
            env["OPENCODE_DISABLE_" + name] = "1"
        if mode == "file":
            path = root / "catalog.json"
            path.write_text(json.dumps({"kunavo": catalog}))
            env["OPENCODE_MODELS_PATH"] = str(path)
        settings = dict(baseURL=f"http://127.0.0.1:{server.server_port}/v1", apiKey=KEY)
        config = {"providers": {"kunavo": {"settings": settings}}}
        (root / "config/opencode/opencode.json").write_text(json.dumps(config))
        fixture = root / "work" / ("unit." + kind)
        fixture.write_bytes(blank_pdf() if kind == "pdf" else (HERE / "kunavo-icon.png").read_bytes())
        for model in ids:
            server.calls = []
            command = ["/usr/bin/sandbox-exec", "-D", "ROOT=" + str(root), "-f", HERE / "loopback.sb",
                       cli, "run", "--standalone", "--model", "kunavo/" + model, "--format", "json",
                       "--title", "Unit check", "--file", fixture, "--", "UNIT_PING"]
            result = subprocess.run(command, cwd=root / "work", env=env, timeout=48,
                                    stdin=subprocess.DEVNULL, capture_output=True, text=True)
            if result.returncode or "fixture OK" not in result.stdout or len(server.calls) != 1:
                raise RuntimeError(f"Unexpected local response for {model}, {mode}, {kind}")
            sent_id, png, pdf, warning = server.calls[0]
            forwarded = png if kind == "png" else pdf
            if model != sent_id or (png and pdf) or forwarded == warning:
                raise RuntimeError(f"Unexpected attachment representation for {model}, {mode}, {kind}")
            yield mode, model, kind, int(forwarded), int(warning)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("binary", type=Path)
    parser.add_argument("catalog", type=Path, help="Local copy of the public Kunavo v2 provider record")
    parser.add_argument("--all", action="store_true", help="Check all provider models, not just a GPT and Claude pair")
    args = parser.parse_args()
    if sys.platform != "darwin" or not Path("/usr/bin/sandbox-exec").is_file():
        raise SystemExit("A Mac with sandbox-exec is required.")
    payload = args.catalog.read_bytes()
    print("Provider SHA-256", hashlib.sha256(payload).hexdigest(), file=sys.stderr)
    catalog = json.loads(payload)
    if catalog.get("id") != "kunavo" or not catalog.get("models"):
        raise SystemExit("Expected one Kunavo provider record.")
    ids = sorted(catalog["models"]) if args.all else ["gpt-6-sol", "claude-sonnet-4-6"]
    if not all(re.fullmatch(r"[a-z0-9.-]+", name) for name in ids):
        raise SystemExit("Unexpected provider model ID.")
    output = csv.writer(sys.stdout, lineterminator="\n")
    output.writerow(["catalog", "model", "fixture", "forwarded", "warning_in_request"])
    with ThreadingHTTPServer(("127.0.0.1", 0), Receiver) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            for kind in ("pdf", "png"):
                for mode in ("bundled", "file"):
                    for row in check(server, args.binary, catalog, ids, mode, kind):
                        output.writerow(row)
                        sys.stdout.flush()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
