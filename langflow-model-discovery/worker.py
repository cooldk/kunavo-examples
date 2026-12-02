"""Private worker: do not invoke directly; run_demo.py supplies a clean env."""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib.metadata import version
import json
from pathlib import Path
import sys
import threading
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
PROVIDER = "OpenAI Compatible"
FAKE_TOKEN = "local-fixture-only-not-a-real-key"
policy = {"port": None, "blocked_connects": 0, "blocked_dns": 0, "local_connects": 0}


def network_guard(event, args):
    # The original library transport still opens real sockets. The audit hook
    # rejects every outbound socket except our own fixture server, even if a
    # dependency unexpectedly attempts telemetry or follows a redirect.
    if event == "socket.connect":
        address = args[1]
        if not (isinstance(address, tuple) and address[0] == "127.0.0.1" and address[1] == policy["port"]):
            policy["blocked_connects"] += 1
            raise PermissionError("Fixture guard rejected a non-fixture connection")
        policy["local_connects"] += 1
    elif event == "socket.getaddrinfo":
        host = args[0].decode("ascii") if isinstance(args[0], bytes) else args[0]
        if host != "127.0.0.1":
            policy["blocked_dns"] += 1
            raise PermissionError("Fixture guard rejected a non-fixture DNS lookup")


sys.addaudithook(network_guard)

# Import the actual packages only after the network guard is active.
import lfx_openai_compatible
from lfx_openai_compatible import discovery
from lfx.base.models import provider_registry
from lfx.base.models.unified_models import get_live_only_providers, get_model_providers
from lfx.extension import load_extension


class FixtureServer(ThreadingHTTPServer):
    daemon_threads = True
    case = None
    requests = None


class FixtureHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_args):
        pass  # Never emit request headers, fake tokens, or arbitrary paths.

    def do_GET(self):
        case = self.server.case
        authorization = self.headers.get("Authorization")
        self.server.requests.append({
            "case": case["name"], "method": "GET", "path": self.path,
            "authorization_present": authorization is not None,
            "authorization_matches_fixture": authorization == "Bearer " + FAKE_TOKEN,
        })
        if self.path == "/redirect-trap":
            status, body = 200, b'{"data":[{"id":"must-not-appear"}]}'
        elif self.path != "/v1/models":
            status, body = 404, b'{"error":"fixture route not found"}'
        else:
            status = case["status"]
            body = case["raw"].encode() if "raw" in case else json.dumps(case["body"]).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if case.get("redirect"):
            self.send_header("Location", f"http://127.0.0.1:{self.server.server_port}/redirect-trap")
        self.end_headers()
        self.wfile.write(body)


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def summarize(models):
    return [{key: model[key] for key in ("name", "model_type", "tool_calling", "provider")} for model in models]


def run():
    bundle_root = Path(lfx_openai_compatible.__file__).parent
    provider_registry.clear()
    loaded = load_extension(bundle_root)
    if not loaded.ok:
        raise RuntimeError(f"Real extension load failed: {loaded.errors}")
    discover = provider_registry.live_discovery_for(PROVIDER)
    validate = provider_registry.validator_for(PROVIDER)
    registration = {
        "registered": provider_registry.is_registered(PROVIDER),
        "in_provider_catalog": PROVIDER in get_model_providers(),
        "live_only": PROVIDER in get_live_only_providers(),
        "components": loaded.components,
        "api_key_optional": provider_registry.is_api_key_optional(PROVIDER),
        "original_discovery_callback": discover is discovery.fetch_live_openai_compatible_models,
        "original_validator_callback": validate is discovery.validate_openai_compatible_credentials,
    }
    if not all(v for k, v in registration.items() if k != "components") or loaded.components:
        raise RuntimeError("Unexpected provider registration contract")
    cases = json.loads((ROOT / "fixtures/cases.json").read_text())
    server = FixtureServer(("127.0.0.1", 0), FixtureHandler)
    server.requests = []
    policy["port"] = server.server_port
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    observed = []
    try:
        for case in cases:
            server.case = case
            variables = {"OPENAI_COMPATIBLE_BASE_URL": f"http://127.0.0.1:{server.server_port}" + case["suffix"]}
            if not case.get("no_key"):
                variables["OPENAI_COMPATIBLE_API_KEY"] = FAKE_TOKEN
            error_type = None
            try:
                validate(PROVIDER, variables)
                validator_ok = True
            except ValueError as error:
                validator_ok = False
                error_type = type(error).__name__
            # This is the only behavior patched in the provider: replacing a
            # user's stored variables with synthetic local fixture values.
            with patch.object(discovery, "get_provider_variable_value", side_effect=lambda _user, key: variables.get(key)):
                llm = discover("synthetic-fixture-user", "llm")
                embeddings = discover("synthetic-fixture-user", "embeddings")
            observed.append({
                "case": case["name"], "validator_ok": validator_ok,
                "validator_error_type": error_type,
                "llm": summarize(llm), "embeddings": summarize(embeddings),
                "expectations_met": validator_ok == case["validator_ok"]
                and [m["name"] for m in llm] == case["names"]
                and [m["name"] for m in embeddings] == case["names"],
            })
        requests = server.requests.copy()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)
        provider_registry.clear()
    all_met = all(row["expectations_met"] for row in observed)
    all_met = all_met and policy["blocked_connects"] == 0 and policy["blocked_dns"] == 0
    all_met = all_met and len(requests) == 3 * len(cases) and all(r["path"] == "/v1/models" for r in requests)
    return {
        "checked_at_utc": datetime.now(timezone.utc).isoformat(),
        "versions": {name: version(name) for name in ("lfx", "lfx-openai-compatible", "httpx", "langchain-openai")},
        "python": sys.version.split()[0],
        "source_sha256": {"discovery.py": sha256(discovery.__file__), "extension.json": sha256(bundle_root / "extension.json")},
        "fixture_sha256": sha256(ROOT / "fixtures/cases.json"),
        "scope": "released provider registry and callbacks over real loopback HTTP; no UI, workflow, inference or billing",
        "registry": registration,
        "observations": observed,
        "requests": requests,
        "network": {key: value for key, value in policy.items() if key != "port"},
        "all_case_expectations_met": all_met,
    }


if __name__ == "__main__":
    print(json.dumps(run()))
