"""Exercise LLM's real CLI against synthetic loopback responses, never a provider."""

import importlib.metadata
import json
import os
from pathlib import Path
import platform
import socket
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def main():
    requests = []
    # Ignore system proxy discovery for this loopback-only experiment.
    os.environ["NO_PROXY"] = "*"

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            model = body["model"]
            requests.append({"path": self.path, "model": model})
            if model == "failure":
                self.send_response(400)
                payload = {"error": {"message": "synthetic failure", "type": "invalid_request_error"}}
            else:
                self.send_response(200)
                payload = {"id": "fixture-response", "object": "chat.completion", "created": 0,
                           "model": model, "choices": [{"index": 0, "message": {"role": "assistant", "content": "fixture-ok"}, "finish_reason": "stop"}]}
                if model != "missing":
                    inputs, outputs = (11, 7) if model == "known" else (0, 0)
                    payload["usage"] = {"prompt_tokens": inputs, "completion_tokens": outputs,
                                        "total_tokens": inputs + outputs}
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(payload).encode())

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    original_connect = socket.socket.connect
    denied = []

    def loopback_only(sock, address):
        if not isinstance(address, tuple) or address[:2] != ("127.0.0.1", port):
            denied.append("blocked")
            raise RuntimeError("Only the fixture loopback server is allowed")
        return original_connect(sock, address)

    socket.socket.connect = loopback_only
    try:
        with tempfile.TemporaryDirectory(prefix="llm-synthetic-logs-") as directory:
            # A dedicated LLM path, not the user's settings, plugins, keys or logs.
            os.environ["LLM_USER_PATH"] = directory
            from click.testing import CliRunner
            from llm.cli import cli
            base_url = f"http://127.0.0.1:{port}/v1"
            config = "\n".join(
                f"- model_id: fixture-{name}\n  model_name: {name}\n  api_base: {base_url}\n"
                for name in ["known", "zero", "missing", "failure"]
            )
            Path(directory, "extra-openai-models.yaml").write_text(config)
            runner = CliRunner()
            exits = {}
            for name in ["known", "zero", "missing", "failure"]:
                result = runner.invoke(cli, ["prompt", "synthetic prompt", "-m", f"fixture-{name}", "--no-stream"])
                exits[name] = result.exit_code
                if result.exit_code and name != "failure":
                    raise RuntimeError(f"Fixture {name} failed: {result.output}")
            log_result = runner.invoke(cli, ["logs", "--json", "-n", "0"])
            if log_result.exit_code:
                raise RuntimeError(log_result.output)
            rows = json.loads(log_result.output)
            usage = {r["model"]: {k: r[k] for k in ["input_tokens", "output_tokens"]} for r in rows}
            checks = {
                "three_successes_one_failure": exits == {"known": 0, "zero": 0, "missing": 0, "failure": 1},
                "one_http_request_per_case": [r["model"] for r in requests] == ["known", "zero", "missing", "failure"],
                "only_chat_completions": all(r["path"] == "/v1/chat/completions" for r in requests),
                "three_log_rows": len(rows) == 3,
                "known_usage_preserved": usage.get("fixture-known") == {"input_tokens": 11, "output_tokens": 7},
                "zero_preserved": usage.get("fixture-zero") == {"input_tokens": 0, "output_tokens": 0},
                "missing_stays_unknown": usage.get("fixture-missing") == {"input_tokens": None, "output_tokens": None},
                "failed_call_not_a_response_row": "fixture-failure" not in usage,
                "no_external_connect_attempt": not denied,
                "no_key_file_created": not Path(directory, "keys.json").exists(),
            }
            print(json.dumps({"python": platform.python_version(), "llm": importlib.metadata.version("llm"),
                              "openai": importlib.metadata.version("openai"), "usage": usage,
                              "exits": exits, "http_requests": requests, "assertions": checks,
                              "passed": sum(checks.values()), "total": len(checks),
                              "limits": "Synthetic loopback only; native Click CLI, no browser, remote provider, real key or charge"}, indent=2))
            return 0 if all(checks.values()) else 1
    finally:
        socket.socket.connect = original_connect
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    raise SystemExit(main())
