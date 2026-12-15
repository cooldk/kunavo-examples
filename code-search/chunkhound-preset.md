# How to check the Kunavo preset in ChunkHound

Kunavo’s operator maintains this example with AI assistance. It compares the requests ChunkHound prepares for two LLM roles. All prompts, keys and responses are synthetic.

## Check your build first

From this directory, use the Python environment where ChunkHound is installed.

```sh
python -I -B check.py chunkhound
```

| Checked build | Preset | Python requirement |
| --- | --- | --- |
| [6.2.0](https://pypi.org/project/chunkhound/6.2.0/) | Missing in both wheels and the source package | 3.10 through 3.14 |
| [6.3.0a37](https://pypi.org/project/chunkhound/6.3.0a37/) | Missing in both wheels and the source package | 3.14 |
| [109b8da](https://github.com/chunkhound/chunkhound/commit/109b8dab04fa6dc651640dbea88e63819b9c757b) | Present in the checkout and a local Python build | 3.14 |

For 6.2.0, see the [custom endpoint comparison](chunkhound-620.md). If the check reports `unknown`, make sure you used the right interpreter. A commit hash identifies a source snapshot. Check the actual package before selecting the provider.

## Compare two requests without a key

If the result is `present`, review [compare_preset.py](compare_preset.py). Run each command in a new process with assertions enabled.

```sh
python -I -B compare_preset.py
python -I -B compare_preset.py --schema
```

The script uses a temporary home and project, clears inherited environment settings and intercepts HTTPX requests in memory. A Python audit hook rejects DNS lookups through `getaddrinfo`, socket connections and datagram sends. A passing run ends with `2 intercepted requests, 0 network attempts`.

Both roles use `POST https://api.kunavo.com/v1/chat/completions`. The [provider entry](https://github.com/chunkhound/chunkhound/blob/109b8dab04fa6dc651640dbea88e63819b9c757b/chunkhound/core/config/provider_registry.py#L258-L265) sends the token budget as `max_tokens`. The 6.2.0 custom endpoint uses `max_completion_tokens`.

| Request | Default preset | With `--schema` |
| --- | --- | --- |
| Haiku utility, 32 tokens | No response format | No response format |
| Sonnet synthesis, 48 tokens | `json_object` and a schema in the system prompt | `json_schema` with `strict=true` |

The flag sets `CHUNKHOUND_LLM_SUPPORTS_STRUCTURED_OUTPUTS=true` only in the test. A system prompt can guide output without enforcing its shape. Check [how the gateway handles JSON for Claude](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=chunkhound_roles_1216&utm_content=preset_json#json-output) and validate the returned fields in your application.

## Check the destination before using a real key

- Set `CHUNKHOUND_LLM_PROVIDER=kunavo` and choose a model explicitly. With `CHUNKHOUND_LLM_MODEL=claude-haiku-4-5`, both roles inherit Haiku. The test sets `CHUNKHOUND_LLM_SYNTHESIS_MODEL=claude-sonnet-4-6` for the second role.
- A project’s `.chunkhound.json` can override `CHUNKHOUND_LLM_BASE_URL` while retaining the environment key. The test resolves both settings against reserved `.invalid` names and makes no requests to them. Review project, role and CLI overrides in a trusted directory.
- ChunkHound reads `CHUNKHOUND_LLM_API_KEY`. A `KUNAVO_API_KEY` set for Gortex alone leaves this preset unconfigured. Keep live credentials out of project files. Live requests may transmit code and incur charges.

Tested with Python 3.14.7, an unpublished local Python wheel built from 109b8da, OpenAI SDK 2.33.0 and HTTPX 0.29.0. The checks cover request construction and synthetic response parsing. They skip network transport, hosted inference, native indexing, embedding, reranking and end-to-end research.
