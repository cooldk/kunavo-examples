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
| [6.3.0a38](https://pypi.org/project/chunkhound/6.3.0a38/) through [6.3.0a42](https://pypi.org/project/chunkhound/6.3.0a42/) | Present in all 15 main-package archives across five pre-releases | 3.14 |
| [109b8da](https://github.com/chunkhound/chunkhound/commit/109b8dab04fa6dc651640dbea88e63819b9c757b) | Present in the checkout and a local Python build | 3.14 |

For 6.2.0, see the [custom endpoint comparison](chunkhound-620.md). If the check reports `unknown`, make sure you used the right interpreter. A commit hash identifies a source snapshot. Check the actual package before selecting the provider.

## Try the a42 pre-release

Start in this directory with a fresh disposable environment. Use a new directory name if `.venv` already exists. The commands below use `uv` on a POSIX shell. Installation downloads dependencies. The checks use local fixtures.

```sh
uv venv --python 3.14 .venv
uv pip install --python .venv/bin/python 'chunkhound==6.3.0a42' 'chunkhound-native==6.3.0a42'
uv pip check --python .venv/bin/python
source .venv/bin/activate
python -I -B check.py chunkhound
```

We tested the published a38 and a42 pairs on Apple Silicon. For a42 we used the PyPI source distribution and matching native wheel. A full dependency download timed out, so we reused cached dependencies and verified the environment with `uv pip check`. We inspected the intermediate archives without running them.

## Test the scanner separately

On Python 3.14, `present` above only tells you the provider exists. A source install can mix Python code from one revision with a compiled scanner from another. If you see `scan_files() got an unexpected keyword argument 'max_depth'`, check that pairing before changing your API key.

Run [check_chunkhound_scan.py](check_chunkhound_scan.py) in a trusted ChunkHound environment. It scans its own temporary files, takes no project path and needs no model key.

```sh
python -I -B check_chunkhound_scan.py
```

We tried a folder with one Python file at its root and another in a subdirectory on Apple Silicon. The [Python walker at 109b8da](https://github.com/chunkhound/chunkhound/blob/109b8dab04fa6dc651640dbea88e63819b9c757b/chunkhound/utils/file_patterns.py#L500-L515) passes the depth keyword even on a default scan.

| Python code | Native extension | What happened |
| --- | --- | --- |
| 6.3.0a37 | 6.3.0a37 | Default scan passed. This Python walker has no depth option. |
| 6.3.0a38 | 6.3.0a38 | Both scans passed. |
| 6.3.0a42 | 6.3.0a42 | Default found both files. Depth 1 found just the root file. |
| 6.3.0a42 | 6.3.0a37 | The default scan failed on `max_depth` before the depth-limited scan could run. |
| 109b8da | Built from 109b8da | Default scan found both files. Depth 1 found just the root file. |
| 109b8da | [6.3.0a37](https://pypi.org/project/chunkhound-native/6.3.0a37/) | Both scans rejected the unexpected keyword. |
| 109b8da | 6.2.0 | The Python code could not import `IgnoreMatcher`. |

These failures apply to mixed builds. Keep released packages paired. When developing from a checkout, follow the [upstream build instructions](https://github.com/chunkhound/chunkhound/blob/109b8dab04fa6dc651640dbea88e63819b9c757b/CONTRIBUTING.md#3-build-the-rust-extension) and run `make dev` there. Use the interpreter that contains the rebuilt extension. The [upstream Makefile](https://github.com/chunkhound/chunkhound/blob/109b8dab04fa6dc651640dbea88e63819b9c757b/Makefile#L45-L58) uses `uv run --no-sync` after building so a sync does not replace that extension with a locked wheel. A version string alone can be misleading after a local build.

## Compare two requests without a key

If the result is `present`, review [compare_preset.py](compare_preset.py). Run each command in a new process with assertions enabled.

```sh
python -I -B compare_preset.py
python -I -B compare_preset.py --schema
```

The script uses a temporary home and project, clears inherited environment settings and intercepts requests through the HTTP transport used by the SDK (`httpx` or `httpx2`) in memory. A Python audit hook rejects DNS lookups through `getaddrinfo`, socket connections and datagram sends. A passing run ends with `2 intercepted requests, 0 network attempts`.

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

On Python 3.14.7 with 6.3.0a42, both commands passed with OpenAI SDK 2.2.0 and httpx 0.28.1, and again with SDK 3.71.0 and httpx2 2.16.0. Together they intercepted eight requests with zero network attempts. An earlier check used a local wheel built from 109b8da with OpenAI SDK 2.33.0 and HTTPX 0.29.0. The two request checks cover request construction and synthetic response parsing. They skip network transport, hosted inference, native indexing, embedding, reranking and end-to-end research.
