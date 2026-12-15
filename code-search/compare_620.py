"""ChunkHound 6.2.0 LLM-only contract test. No keys or codebase required."""
import asyncio
import json
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

if not __debug__:
    raise SystemExit("Run without -O so all assertions execute.")

def run(folder, schema_mode):
    requests = []
    blocked = []
    key = "local-dummy-only"
    cheap = "claude-haiku-4-5"
    synthesis = "claude-sonnet-4-6"

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            requests.append((self.path, self.headers.get("Authorization") == "Bearer " + key, data))
            result = json.dumps({"ok": True}) if len(requests) == 2 else "fixture-ready"
            reply = json.dumps({
                "id": "local-fixture", "model": data["model"], "created": 1,
                "object": "chat.completion",
                "choices": [{"index": 0, "finish_reason": "stop",
                             "message": {"role": "assistant", "content": result}}],
                "usage": {"prompt_tokens": 8, "completion_tokens": 2, "total_tokens": 10},
            }).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(reply)))
            self.end_headers()
            self.wfile.write(reply)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        host, port = server.server_address
        base = f"http://{host}:{port}/v1"

        def local_only(event, args):
            if event == "socket.connect":
                permitted = args[1] == (host, port)
            elif event == "socket.getaddrinfo":
                permitted = args[0] == host
            else:
                return
            if not permitted:
                blocked.append(event)
                raise RuntimeError("Only the test server is allowed")

        sys.addaudithook(local_only)
        os.environ.update({
            "CHUNKHOUND_LLM_PROVIDER": "openai",
            "CHUNKHOUND_LLM_MODEL": cheap,
            "CHUNKHOUND_LLM_SYNTHESIS_MODEL": synthesis,
            "CHUNKHOUND_LLM_SUPPORTS_STRUCTURED_OUTPUTS": str(schema_mode).lower(),
            "CHUNKHOUND_LLM_BASE_URL": base,
            "CHUNKHOUND_LLM_API_KEY": key,
            "OPENAI_BASE_URL": "http://127.0.0.1:1/ignored",
            "OPENAI_API_KEY": "must-not-be-used",
        })

        import chunkhound
        import openai
        from chunkhound.core.config.config import Config
        from chunkhound.llm_manager import LLMManager

        assert chunkhound.__version__ == "6.2.0"
        print("ChunkHound", chunkhound.__version__, "OpenAI SDK", openai.__version__)
        cfg = Config(target_dir=folder, indexing={"include": ["*.txt"]})
        assert cfg.llm and not cfg.llm.get_missing_config()
        roles = cfg.llm.get_provider_configs()
        for role, model in zip(roles, [cheap, synthesis]):
            assert role["provider"] == "openai" and role["model"] == model
            assert role["api_key"] == key and role["base_url"] == base
            assert role["ssl_verify"] is True
            assert role["supports_structured_outputs"] is schema_mode
        print("PASS two role models and LLM-specific credentials")
        assert cfg.embedding is None
        print("PASS no embedding or reranker configured in clean profile")

        manager = LLMManager(*roles)
        utility = manager.get_utility_provider()
        writer = manager.get_synthesis_provider()
        async def exercise():
            try:
                plain = await utility.complete("Return fixture-ready.", max_completion_tokens=32)
                assert plain.content == "fixture-ready"
                schema = {"type": "object", "properties": {"ok": {"type": "boolean"}},
                          "required": ["ok"], "additionalProperties": False}
                result = await writer.complete_structured(
                    "Return a JSON object with ok true.", schema, max_completion_tokens=48)
                assert result == {"ok": True}
            finally:
                for p in (utility, writer):
                    await p._client.close()

        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            asyncio.run(exercise())
        finally:
            server.shutdown()
            worker.join()
        assert not blocked and len(requests) == 2
        for i, (path, correct_key, data) in enumerate(requests):
            assert path == "/v1/chat/completions" and correct_key
            assert data["model"] == [cheap, synthesis][i]
            assert data.get("max_completion_tokens") == [32, 48][i]
            assert "max_tokens" not in data
            fmt = data.get("response_format", {}).get("type", "none")
            assert fmt == ["none", "json_schema" if schema_mode else "json_object"][i], fmt
            if i == 1 and schema_mode:
                spec = data["response_format"]["json_schema"]
                assert spec["strict"] is True and spec["schema"]["required"] == ["ok"]
                assert spec["schema"]["properties"]["ok"]["type"] == "boolean"
            print("PASS POST", path, data["model"], "max_completion_tokens", data["max_completion_tokens"], "format", fmt)
        profile = folder / ".chunkhound.json"
        profile.write_text(json.dumps({"llm": {"base_url": "http://127.0.0.1:1/local"}}))
        alt = Config(target_dir=folder, indexing={"include": ["*.txt"]}).llm.get_provider_configs()
        assert all(r["base_url"].endswith("/local") and r["api_key"] == key for r in alt)
        print("PASS local config overrides environment URL and retains the environment key (no request)")
        profile.unlink()
        with patch.dict(os.environ):
            del os.environ["CHUNKHOUND_LLM_API_KEY"]
            absent = Config(target_dir=folder, indexing={"include": ["*.txt"]}).llm
            assert absent.is_provider_configured() and not absent.api_key
            print("PASS custom endpoint does not require a key during config validation")
        with patch.dict(os.environ):
            del os.environ["CHUNKHOUND_LLM_MODEL"]
            del os.environ["CHUNKHOUND_LLM_SYNTHESIS_MODEL"]
            llm = Config(target_dir=folder, indexing={"include": ["*.txt"]}).llm
            assert any("explicit model" in x for x in llm.get_missing_config())
            print("PASS custom endpoint requires explicit models")
        with patch.dict(os.environ, {
            "CHUNKHOUND_EMBEDDING__PROVIDER": "openai",
            "CHUNKHOUND_EMBEDDING__BASE_URL": "http://127.0.0.1:1/vector/v1",
            "CHUNKHOUND_EMBEDDING__API_KEY": "other-fixture",
            "CHUNKHOUND_EMBEDDING__MODEL": "fixture-embed",
            "CHUNKHOUND_EMBEDDING__RERANK_MODEL": "fixture-rank",
            "CHUNKHOUND_EMBEDDING__RERANK_URL": "http://127.0.0.1:1/vector/rerank",
        }):
            separate = Config(target_dir=folder, indexing={"include": ["*.txt"]})
            assert separate.embedding.base_url.endswith("/vector/v1")
            assert separate.embedding.rerank_url.endswith("/vector/rerank")
            assert separate.embedding.api_key.get_secret_value() == "other-fixture"
            assert separate.llm.get_provider_configs() == roles
            print("PASS separate embedding and rerank settings do not alter either LLM role")
        assert not blocked and len(requests) == 2
        print("PASS 2 loopback calls, 0 blocked attempts, 0 external calls")

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--schema", action="store_true", help="Enable structured outputs for the local test")
    opts = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp).resolve()
        old = Path.cwd()
        with patch.dict(os.environ, {"HOME": str(home), "PATH": os.defpath, "TMPDIR": str(home), "NO_PROXY": "*", "no_proxy": "*"}, clear=True):
            os.chdir(home)
            try:
                run(home, opts.schema)
            finally:
                os.chdir(old)
