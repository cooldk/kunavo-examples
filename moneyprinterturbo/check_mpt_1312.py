"""Run with python -I -B path/to/check_mpt_1312.py from a supported MoneyPrinterTurbo checkout.

This test uses an isolated MPT_HOME and synthetic data. No inference or video calls.
"""
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import tomllib
from types import SimpleNamespace
from unittest.mock import patch

import httpx
from loguru import logger

BASE = "https://api.kunavo.com/v1"
MODEL = "claude-haiku-4-5"
FIXTURE = "offline-example"
ROOT = Path.cwd()
HASHES = {
    "1.3.12": {
        "app/__init__.py": "696a955b1c97ec5d2bc9823d3891378eae2745b3ed9820a278ce725c50ac3bb3",
        "config.example.toml": "2859ed4fb084ec30299c4bba383ca67d62b4a89097a61240075c7c7605b663aa",
        "app/services/llm.py": "115b54ba1a384e6b1a2d460add2d0920c3130e9f7fb8ae889d36f060a9b08718",
        "app/models/llm_provider.py": "9c8fe3301de6b2b5d04683505d78e7902f2a4d152c515cecb5ad31a9e6da3afd",
        "app/paths.py": "227e1b91f02271709b5fa66451dbd662541b8a4a91e4630f7e49532737901735",
        "app/config/config.py": "7dae2ae90209f0e29e823e44abd5605e77921c6adfdf7c01f3aeb3fc29c62d30",
        "webui/Main.py": "8a8b7b4364a1b9958fbf6b889e6e4ca248d3ef2fc3efd016a36cb916c8e7c751"
    },
    "1.3.13": {
        "app/__init__.py": "b391f65281f5c6a1651588ed807f7ff6733b4504695473c880b2cce9435975c3",
        "config.example.toml": "7321550981672b895ac9d24ba4995e68efaf53c346dbddc69e987111476df39f",
        "app/services/llm.py": "084563926cbc253550e5e587d563eeefa6e2c8db11920bc4825042ea164668ac",
        "app/models/llm_provider.py": "59be7a2b2e00ee0cc9ee3a6246e551d996903efdbde5fa887ff5016e4d156c42",
        "app/paths.py": "227e1b91f02271709b5fa66451dbd662541b8a4a91e4630f7e49532737901735",
        "app/config/config.py": "7dae2ae90209f0e29e823e44abd5605e77921c6adfdf7c01f3aeb3fc29c62d30",
        "webui/Main.py": "522a0960171e560e81779880f6cc9d280b0db03e408f9c866cb341ed74dc4ea9",
        "app/providers/llm/definitions/openai.py": "0506355929b5df862d83d0905ad2d35868a8a7c32d9f0d260457bf3338c01a82",
        "app/providers/llm/adapters/openai.py": "d06e2c00ed6d85a0083f83fb0b57cb555f90c303c45990ebc6852e3a611ea41c",
        "app/providers/llm/spec.py": "8ae43713771a38bdc4af5b340297ecea7b68de74e3d30528dbabda8fc3222993",
        "webui/settings/llm_panel.py": "00ac66bfdb2754bb93f07fc6bd90997b53ecf661ca504647540203c1a50c1a93",
        "webui/settings/navigation.py": "a0d3c686038dcccf940018dbcd0380c88c8086eba7a3fdb30c5154b4d43ad17a",
        "webui/settings/provider_panel.py": "712294536f9fd581ca9e30cfa90324ebaa87db6f2685f1cf39a42a01674b38da",
        "webui/core/settings.py": "cad6c52cf5eac1a4c26eab266afdbcaa5984e887bba5f099169165dd540433cc",
        "webui/core/widgets.py": "e90e6afbbedf582871be5a8216b4100a1d0e4c72d57c27b31f8dff93ca601780"
    }
}


# The source build has the same __version__ as the tag, but adds a separate provider.
NATIVE = "7d1759d"
HASHES[NATIVE] = {
    **HASHES["1.3.13"],
    "config.example.toml": "f8582bffec36b12778c1be2bcbe1770d698b952c60f2b9b58e637c3c33a4ae57",
    "app/models/llm_provider.py": "ee43754259aa1380f22c046a6e7e15a6c9a5c58c1ccf5cd12e9af6494b9cb1da",
    "app/providers/llm/definitions/kunavo.py": "cbd521fe2b7ab5830a7ccd9bfdb44fa41c39cd948ecd1e4faa1d67855ac02689",
}


def release():
    for version, files in HASHES.items():
        for filename, digest in files.items():
            data = (ROOT / filename).read_bytes().replace(b"\r\n", b"\n")
            if hashlib.sha256(data).hexdigest() != digest:
                break
        else:
            return version
    raise SystemExit("Use v1.3.12, v1.3.13 or commit 7d1759d from the guide.")


def check(directory, version):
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
    from openai import OpenAI
    from app import __version__
    from app.config import config
    from app.models.llm_provider import get_llm_provider, normalize_provider_override
    from app.services import llm

    native = version == NATIVE
    assert __version__ == ("1.3.13" if native else version)
    target = "kunavo" if native else "openai"
    assert (get_llm_provider("kunavo") is not None) == native
    path = Path(config.config_file).resolve()
    assert path == root / "config.toml"
    provider = get_llm_provider("openai")
    assert provider.adapter == "openai_compatible" and provider.requires_api_key
    assert provider.resolve_base_url("") == "https://api.openai.com/v1"
    assert provider.resolve_model_name("") == "gpt-5.5"
    print(f"PASS {version} blank OpenAI fields resolve to the OpenAI endpoint and model")

    if native:
        provider = get_llm_provider(target)
        assert provider.adapter == "openai_compatible" and provider.requires_api_key
        assert provider.resolve_base_url("") == BASE and provider.resolve_model_name("") == MODEL
        print("PASS blank Kunavo fields resolve to the Kunavo chat endpoint and model")

    def save(**fields):
        for name, value in fields.items():
            assert config.update_config_nonblocking(config.app, name, value)
        assert config.try_save_config()
        saved = config.load_config()["app"]
        assert all(saved[k] == v for k, v in fields.items())
        return saved

    # These are the persistence calls used by the settings panel.
    # In 1.3.13, the provider being edited may differ from the active provider.
    if version != "1.3.12":
        ui = SimpleNamespace(session_state={})
        # Isolate the two callbacks from the Streamlit runtime and speech services.
        stubs = {"streamlit": ui, "webui.settings.tts": SimpleNamespace(tts_config_snapshots=None)}
        with patch.dict(sys.modules, stubs):
            from webui.settings import navigation
        assert config.app["llm_provider"] == "moonshot"
        navigation.select_llm_for_settings(target)
        assert ui.session_state["settings_llm_browse"] == target
        assert config.app["llm_provider"] == "moonshot"
    else:
        save(llm_provider="openai")

    def test_selected():
        # Recreate the connection button's override without changing the active provider.
        if version != "1.3.12":
            snapshot = config.snapshot_config_with_pending(config.app)
            selected = ui.session_state["settings_llm_browse"]
            return llm.test_connection(app_config={**snapshot, "llm_provider": selected})
        return llm.test_connection()

    before = save(openai_api_key="fixture-old",
                  openai_base_url="https://old.example/v1", openai_model_name="fixture-model")
    prior_image_settings = {k: v for k, v in before.items() if k.startswith("openai_image_")}
    assert prior_image_settings
    key, url, model = [provider.config_key(s) if native else f"openai_{s}"
                       for s in ("api_key", "base_url", "model_name")]
    save(**{key: "", url: normalize_provider_override(BASE, provider.default_base_url),
            model: normalize_provider_override(MODEL, provider.default_model)})
    issued, closed = [], []
    close = OpenAI.close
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
        OpenAI, "close", record_close
    ):
        ok, error, _ = test_selected()
        assert not ok and "api_key is not set" in error and not issued
        print("PASS blank key stops before any request")

        if native:
            print("PASS existing OpenAI key is never used as a Kunavo fallback")
        current = save(**{key: FIXTURE})
        persisted = tomllib.loads(path.read_text(encoding="utf-8"))["app"]
        assert persisted[key] == FIXTURE and FIXTURE in path.read_text(encoding="utf-8")
        assert current[url] == ("" if native else BASE)
        assert current[model] == ("" if native else MODEL)
        assert all(current[k] == v for k, v in prior_image_settings.items())
        fields = ("openai_api_key", "openai_base_url", "openai_model_name")
        if native:
            assert all(persisted[k] == before[k] for k in fields)
            print("PASS OpenAI profile preserved and separate Kunavo key stored in plain text")
        else:
            assert all(current[k] != before[k] for k in fields)
            print("PASS this profile replaced OpenAI settings and saved the key in plain text")
        print("PASS separate image settings were unchanged")

        assert test_selected()[:2] == (True, "")
        if version != "1.3.12":
            assert config.load_config()["app"]["llm_provider"] == "moonshot"
            assert config.app["llm_provider"] == "moonshot"
            print(f"PASS browsing and testing {target} left Moonshot active")
            navigation.activate_settings_provider("llm", target)
            assert config.load_config()["app"]["llm_provider"] == target
            assert config.app["llm_provider"] == target
            print("PASS explicit activation switched and saved the provider")
        text = llm.generate_script("Lakeside sunrise", language="en")
        assert text == script
        assert llm.generate_terms("Lakeside sunrise", text, amount=2) == terms
        ok, error, _ = llm.test_connection()
        assert not ok and "404" in error and FIXTURE not in error
        assert not expected and issued == ["POST"] * 4 and closed == [True] * 4
        assert not blocked
        if native:
            navigation.activate_settings_provider("llm", "openai")
            restored = config.load_config()["app"]
            assert restored["llm_provider"] == "openai"
            assert all(restored[k] == before[k] for k in fields)
            assert restored[key] == FIXTURE
            print("PASS returning to OpenAI restored the original selection and kept both profiles")
        print("PASS connection, script, search terms and simulated 404")
        print("PASS four in-memory requests to the expected path, four clients closed, no network")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization so assertions are active.")
    version = release()
    with tempfile.TemporaryDirectory() as temporary:
        check(temporary, version)
    assert not Path(temporary).exists()
    print("PASS temporary profile removed")
