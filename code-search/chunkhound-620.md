# How ChunkHound 6.2.0 sends structured requests

This is a local test for anyone using Chat Completions with [ChunkHound 6.2.0](https://pypi.org/project/chunkhound/6.2.0/). The source distribution predates the [Kunavo preset](https://github.com/chunkhound/chunkhound/pull/658). Maintained by Kunavo's operator with AI assistance.

## Run the comparison

Review [compare_620.py](compare_620.py) first. From this directory, use the Python environment where ChunkHound 6.2.0 is installed. Start a separate process each time because the script sets a Python audit hook. Keep assertions enabled.

```sh
python -I -B compare_620.py
python -I -B compare_620.py --schema
```

The test runs a local HTTP server, isolates the home and working directories, clears inherited application settings and supplies a dummy key. It uses a fixed response and checks the exact path and fields sent by both LLM roles. The only allowed connection in the script is to its own loopback listener.

| Request | Structured outputs off | Structured outputs on |
| --- | --- | --- |
| Plain utility request | No response_format | No response_format |
| Structured synthesis request | json_object | json_schema with strict=true |

Both roles used `POST /v1/chat/completions` and `max_completion_tokens`. The rightmost column verifies that the schema reached the test server. It cannot verify that a hosted model enforces it. Parse the response and validate required fields. For example, the [gateway’s response format notes](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=code_search_1216&utm_content=structured#json-output) explain why Claude can still return prose with `json_object`.

Tested with Python 3.12, the 6.2.0 PyPI source and OpenAI SDK 2.33.0. The test uses ChunkHound's configuration loader, LLM manager and HTTP client. It skips repository indexing, search and model inference.

## If you need the LLM before the preset ships

The existing OpenAI-compatible route accepts a custom base URL. Only in a trusted project and an isolated profile, check the resolved destination before adding a key. These are example values for that version.

| Setting | Example |
| --- | --- |
| CHUNKHOUND_LLM_PROVIDER | openai |
| CHUNKHOUND_LLM_BASE_URL | https://api.kunavo.com/v1 |
| CHUNKHOUND_LLM_MODEL | claude-haiku-4-5 |
| CHUNKHOUND_LLM_SYNTHESIS_MODEL | claude-sonnet-4-6 |
| CHUNKHOUND_LLM_SUPPORTS_STRUCTURED_OUTPUTS | true for the schema test |

A local `.chunkhound.json` can override the base URL. A successful configuration check can also occur without a key. Verify role-specific settings and CLI overrides. For live use, provide a dedicated `CHUNKHOUND_LLM_API_KEY` through your environment without writing it to the repository. Live calls can cost money and transmit source excerpts. Use only data you are permitted to share. Embeddings and reranking have separate settings. The script does not configure them or test end-to-end research.
