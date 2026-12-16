"""Test a ChunkHound build containing the Kunavo provider. All replies are synthetic."""

import argparse
import asyncio
import json
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch


TARGET = "https://api.kunavo.com/v1"
MODELS = ("claude-haiku-4-5", "claude-sonnet-4-6")
KEY = "fixture-only-no-secret"
SCHEMA = {
    "type": "object",
    "properties": {"fixture_id": {"type": "integer"}},
    "required": ["fixture_id"],
    "additionalProperties": False,
}


async def check(folder, strict):
    attempts = []

    def deny_network(event, args):
        if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
            attempts.append(event)
            raise RuntimeError("Network disabled in this example")

    sys.addaudithook(deny_network)

    import chunkhound
    import openai

    # Both modules can be installed. Intercept the one the SDK actually uses.
    backends = {cls.__module__.split(".")[0] for cls in openai.DefaultAsyncHttpxClient.__mro__}
    if "httpx2" in backends:
        import httpx2 as transport_api
    elif "httpx" in backends:
        import httpx as transport_api
    else:
        raise SystemExit("Unknown OpenAI transport. No requests made.")

    from chunkhound.core.config.config import Config
    from chunkhound.core.config.provider_registry import OPENAI_COMPATIBLE_PROVIDERS
    from chunkhound.llm_manager import LLMManager

    print("ChunkHound", chunkhound.__version__, "OpenAI SDK", openai.__version__,
          transport_api.__name__, transport_api.__version__, "Python", sys.version.split()[0])
    if "kunavo" not in OPENAI_COMPATIBLE_PROVIDERS:
        raise SystemExit("This build lacks the Kunavo preset. No requests made.")

    def load():
        cfg = Config(target_dir=folder, indexing={"include": ["*.txt"]})
        assert cfg.llm and cfg.embedding is None
        return cfg.llm

    os.environ.update({
        "CHUNKHOUND_LLM_PROVIDER": "kunavo",
        "KUNAVO_API_KEY": "dummy-for-a-different-client",
    })
    if strict:
        os.environ["CHUNKHOUND_LLM_SUPPORTS_STRUCTURED_OUTPUTS"] = "true"
    missing = load().get_missing_config()
    assert any("model" in field for field in missing)
    os.environ["CHUNKHOUND_LLM_MODEL"] = MODELS[0]
    assert any("CHUNKHOUND_LLM_API_KEY" in field for field in load().get_missing_config())
    print("PASS explicit model required, KUNAVO_API_KEY alone is insufficient")

    os.environ.update({
        "CHUNKHOUND_LLM_API_KEY": KEY,
        "OPENAI_BASE_URL": "https://ignored.invalid/v1",
        "OPENAI_API_KEY": "ignored",
    })
    shared = load().get_provider_configs()
    assert [r["model"] for r in shared] == [MODELS[0], MODELS[0]]
    print("PASS both roles inherit CHUNKHOUND_LLM_MODEL")
    os.environ["CHUNKHOUND_LLM_SYNTHESIS_MODEL"] = MODELS[1]
    llm = load()
    assert not llm.get_missing_config()
    roles = llm.get_provider_configs()
    for role, model in zip(roles, MODELS, strict=True):
        assert role["model"] == model and role["provider"] == "kunavo"
        assert role["api_key"] == KEY and not role.get("base_url")
        assert role.get("ssl_verify", True) is True
    assert not attempts
    seen = []

    async def intercept(transport, request):
        data = json.loads(await request.aread())
        seen.append((request.method, str(request.url),
                     request.headers.get("authorization") == "Bearer " + KEY, data))
        content = "fixture-ready" if len(seen) == 1 else '{"fixture_id":17}'
        return transport_api.Response(200, request=request, json={
            "id": "fixture",
            "object": "chat.completion",
            "created": 1,
            "model": data["model"],
            "choices": [{"index": 0, "finish_reason": "stop",
                         "message": {"role": "assistant", "content": content}}],
            "usage": {"prompt_tokens": 4, "completion_tokens": 2, "total_tokens": 6},
        })

    with patch.object(transport_api.AsyncHTTPTransport, "handle_async_request", intercept):
        manager = LLMManager(*roles)
        utility = manager.get_utility_provider()
        writer = manager.get_synthesis_provider()
        try:
            for provider in (utility, writer):
                assert provider.name == "kunavo"
                assert provider.base_url.rstrip("/") == TARGET
            plain = await utility.complete("Say fixture-ready.", max_completion_tokens=32)
            assert plain.content == "fixture-ready"
            result = await writer.complete_structured(
                "Return fixture ID 17 as JSON.", SCHEMA, max_completion_tokens=48)
            assert result == {"fixture_id": 17}
        finally:
            for provider in (utility, writer):
                await provider._client.close()

    assert len(seen) == 2 and not attempts
    for i, (method, url, auth_ok, body) in enumerate(seen):
        assert method == "POST" and url == TARGET + "/chat/completions" and auth_ok
        assert body["model"] == MODELS[i] and body["max_tokens"] == (32, 48)[i]
        assert "max_completion_tokens" not in body
        fmt = body.get("response_format", {})
        if i == 0:
            assert "response_format" not in body
        elif strict:
            assert fmt["type"] == "json_schema"
            assert fmt["json_schema"]["strict"] is True
            assert fmt["json_schema"]["schema"] == SCHEMA
        else:
            assert fmt == {"type": "json_object"}
            assert any(m["role"] == "system" and "fixture_id" in m["content"]
                       for m in body["messages"])
        print("PASS", body["model"], method, url, "max_tokens", body["max_tokens"],
              "response_format", fmt.get("type", "none"))

    # Inspect only. Never send anything to the override.
    override = "https://operator-override.invalid/v1"
    with patch.dict(os.environ, {"CHUNKHOUND_LLM_BASE_URL": override}):
        overridden = load().get_provider_configs()
        assert all(c["base_url"] == override for c in overridden)
        assert len(overridden) == 2
        project = "https://project-override.invalid/v1"
        (folder / ".chunkhound.json").write_text(
            json.dumps({"llm": {"base_url": project}}), encoding="utf-8")
        resolved = load().get_provider_configs()
        assert len(resolved) == 2
        assert all(c["base_url"] == project and c["api_key"] == KEY for c in resolved)
    assert len(seen) == 2 and not attempts
    print("PASS project URL overrides the environment URL for both roles")
    print("PASS environment key retained in configuration, no requests to overrides")
    print("PASS 2 intercepted requests, 0 network attempts")


def main():
    if not __debug__:
        raise SystemExit("Enable assertions by running without -O.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--schema", action="store_true",
                        help="Opt in to strict JSON Schema for the synthetic test")
    options = parser.parse_args()
    previous = Path.cwd()
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp).resolve()
        env = {"HOME": str(path), "USERPROFILE": str(path), "TMPDIR": str(path)}
        if os.name == "nt" and "SystemRoot" in os.environ:
            env["SystemRoot"] = os.environ["SystemRoot"]
        with patch.dict(os.environ, env, clear=True):
            os.chdir(path)
            try:
                asyncio.run(check(path, options.schema))
            finally:
                os.chdir(previous)


if __name__ == "__main__":
    main()
