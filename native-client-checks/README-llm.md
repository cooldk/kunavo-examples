# LLM logs: unknown usage is not zero usage

This exercises the real LLM CLI command handlers against a tiny local HTTP server.
It uses synthetic responses, no model, account, API key, production endpoint, or
charge. Maintained by Kunavo's operator, with AI-assisted code and writing.

From this directory on a POSIX system with Python 3.12:

```sh
python3.12 -m venv .venv-llm
.venv-llm/bin/python -m pip install -r requirements-llm.txt
env -i PATH=/usr/bin:/bin .venv-llm/bin/python -I llm_logs.py
```

Package installation needs the package registry. The experiment itself permits
socket connections only to its own ephemeral `127.0.0.1` HTTP port. It disables
system proxy discovery and sets `LLM_USER_PATH` to a new temporary directory
before importing LLM. It does not read the user's LLM configuration, saved keys,
or log database. All generated configuration and logs are temporary.

The script invokes LLM's native Click CLI via `CliRunner`, registers four local
OpenAI-compatible models, sends four non-streaming prompts, and reads
`llm logs --json -n 0`. It does not mock the SDK or the database writes.

| Synthetic response | Native logged input/output tokens |
|---|---|
| Usage reports 11 / 7 | 11 / 7 |
| Usage explicitly reports 0 / 0 | 0 / 0 |
| No usage object | null / null |
| HTTP 400 error | No successful response log row |

The December 5, 2026 run used LLM 0.38, OpenAI SDK 3.65.0, and Python 3.12.13.
All ten checks passed, including one observed HTTP request per case, three
response-log rows, the preserved usage distinctions, and no key file creation.

This is a log-contract example, not a spend estimator. The numbers are fabricated
test metadata, not measured tokenization or a provider bill. A missing usage value
is unknown, not zero; absence of a successful response row does not establish
what a provider charged. No streaming, tool loop, retryable HTTP error, plugin
pricing logic, remote endpoint, browser, or UI behavior was tested.

These registered-model commands differ from `llm openai endpoint`, whose direct
invocations do not log prompts/responses. See the official
[compatible-model configuration](https://llm.datasette.io/en/stable/other-models.html#configure-an-openai-compatible-model)
and [logging documentation](https://llm.datasette.io/en/stable/logging.html).
