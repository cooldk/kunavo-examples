"""Run with python -I -B path/to/check_mpt_1312.py in a clean v1.3.12 source checkout.

This test uses an isolated MPT_HOME and synthetic data. No inference or video calls.
"""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import tomllib
from unittest.mock import patch

import httpx
from loguru import logger

BASE = "https://api.kunavo.com/v1"
MODEL = "claude-haiku-4-5"
FIXTURE = "offline-example"
ROOT = Path.cwd()
HASHES = {
    "config.example.toml": "2859ed4fb084ec30299c4bba383ca67d62b4a89097a61240075c7c7605b663aa",
    "app/services/llm.py": "115b54ba1a384e6b1a2d460add2d0920c3130e9f7fb8ae889d36f060a9b08718",
    "app/models/llm_provider.py": "9c8fe3301de6b2b5d04683505d78e7902f2a4d152c515cecb5ad31a9e6da3afd",
    "app/paths.py": "227e1b91f02271709b5fa66451dbd662541b8a4a91e4630f7e49532737901735",
    "app/config/config.py": "7dae2ae90209f0e29e823e44abd5605e77921c6adfdf7c01f3aeb3fc29c62d30",
    "webui/Main.py": "8a8b7b4364a1b9958fbf6b889e6e4ca248d3ef2fc3efd016a36cb916c8e7c751",
}


def check(directory):
    root = Path(directory).resolve()
    for key in list(os.environ):
        if key.upper() not in ("SYSTEMROOT", "WINDIR", "PATH", "LANG"):
            del os.environ[key]
    os.environ.update(HOME=str(root), USERPROFILE=str(root), MPT_HOME=str(root))
    sys.path.insert(0, str(ROOT))
    blocked = []

    def no_network(event, args):
        if event in {"socket.connect", "socket.getaddrinfo", "socket.gethostbyname", "socket.sendto"}:
            blocked.append(event)
            raise RuntimeError("Network access disabled")

    sys.addaudithook(no_network)
    logger.disable("app")
    from app import __version__
    from app.config import config
    from app.models.llm_provider import get_llm_provider, normalize_provider_override
    from app.services import llm

    assert __version__ == "1.3.12" and get_llm_provider("kunavo") is None
    path = Path(config.config_file).resolve()
    assert path == root / "config.toml"
    provider = get_llm_provider("openai")
    assert provider.adapter == "openai_compatible" and provider.requires_api_key
    assert provider.resolve_base_url("") == "https://api.openai.com/v1"
    assert provider.resolve_model_name("") == "gpt-5.5"
    print("PASS v1.3.12 defaults point to OpenAI when overrides are blank")

    def save(**fields):
        for name, value in fields.items():
            assert config.update_config_nonblocking(config.app, name, value)
        assert config.try_save_config()
        saved = config.load_config()["app"]
        assert all(saved[k] == v for k, v in fields.items())
        return saved

    # These are the persistence calls used by the settings panel.
    before = save(llm_provider="openai", openai_api_key="fixture-old",
                  openai_base_url="https://old.example/v1", openai_model_name="fixture-model")
    prior_image_settings = {k: v for k, v in before.items() if k.startswith("openai_image_")}
    assert prior_image_settings
    save(openai_api_key="", openai_base_url=normalize_provider_override(BASE, provider.default_base_url),
         openai_model_name=normalize_provider_override(MODEL, provider.default_model))
    issued, closed = [], []
    close = llm.OpenAI.close
    script = "Morning light rolls across the lake."
    terms = ["morning lake", "sunlit water"]
    expected = [
        ("Reply with exactly: OK", "OK", 200),
        ("Lakeside sunrise", script, 200),
        (script, json.dumps(terms), 200),
        ("Reply with exactly: OK", "Model missing", 404),
    ]

    def intercept(transport, request):
        issued.append(request.method)
        phrase, content, status = expected.pop(0)
        assert request.method == "POST" and str(request.url) == BASE + "/chat/completions"
        assert request.headers["authorization"] == "Bearer " + FIXTURE
        payload = json.loads(request.content)
        assert payload["model"] == MODEL and not payload.get("stream")
        message, = payload["messages"]
        assert message["role"] == "user" and phrase in message["content"]
        if status != 200:
            return httpx.Response(status, json={"error": {"message": content, "type": "invalid_request_error"}})
        return httpx.Response(200, json={
            "id": "chatcmpl-test", "object": "chat.completion", "created": 1, "model": MODEL,
            "choices": [{"index": 0, "message": {"role": "assistant", "content": content}, "finish_reason": "stop"}],
        })

    def record_close(client):
        close(client)
        closed.append(client.is_closed())

    with patch.object(httpx.HTTPTransport, "handle_request", intercept), patch.object(
        llm.OpenAI, "close", record_close
    ):
        ok, error, _ = llm.test_connection()
        assert not ok and "api_key is not set" in error and not issued
        print("PASS blank key stops before any request")

        current = save(openai_api_key=FIXTURE)
        persisted = tomllib.loads(path.read_text(encoding="utf-8"))["app"]
        assert persisted["openai_api_key"] == FIXTURE and FIXTURE in path.read_text(encoding="utf-8")
        assert current["openai_base_url"] == BASE and current["openai_model_name"] == MODEL
        assert all(current[k] == v for k, v in prior_image_settings.items())
        fields = ("openai_api_key", "openai_base_url", "openai_model_name")
        assert all(current[key] != before[key] for key in fields)
        print("PASS this profile replaced OpenAI settings and saved the key in plain text")
        print("PASS separate image settings were unchanged")

        assert llm.test_connection()[:2] == (True, "")
        text = llm.generate_script("Lakeside sunrise", language="en")
        assert text == script
        assert llm.generate_terms("Lakeside sunrise", text, amount=2) == terms
        ok, error, _ = llm.test_connection()
        assert not ok and "404" in error and FIXTURE not in error
        assert not expected and issued == ["POST"] * 4 and closed == [True] * 4
        assert not blocked
        print("PASS connection, script, search terms and simulated 404")
        print("PASS four in-memory requests to the expected path, four clients closed, no network")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization so assertions are active.")
    for filename, digest in HASHES.items():
        data = (ROOT / filename).read_bytes().replace(b"\r\n", b"\n")
        if hashlib.sha256(data).hexdigest() != digest:
            raise SystemExit(f"Expected the unmodified v1.3.12 file {filename}")
    with tempfile.TemporaryDirectory() as temporary:
        check(temporary)
    assert not Path(temporary).exists()
    print("PASS temporary profile removed")
