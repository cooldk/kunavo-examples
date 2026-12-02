# Langflow model discovery: validation is not capability testing

A local reproduction for two easily confused stages of configuring an OpenAI-compatible model provider: validating the endpoint and discovering model IDs.

This runs the **released Langflow provider registry and bundle callbacks**, with real HTTP requests to a synthetic loopback server. It does not reimplement their parser. It needs no account, real API key, or model inference.

I maintain Kunavo, an independent API gateway. This example was prepared with AI assistance and verified locally. It is a debugging example, not a claim that a real Kunavo connection or complete Langflow workflow was tested.

## What was actually run

Checked on 2026-12-02 using Python 3.12.13 on macOS arm64:

- `lfx==1.13.5`, from the current stable Langflow release on that date.
- `lfx-openai-compatible==0.2.0`, matching the bundle manifest in that release tag. A separately published 0.2.1 bundle exists; this example does not claim to test it.
- `load_extension` loaded the installed manifest. The actual registry resolved the original validation and discovery functions.
- Ten fixtures produced **30 GET requests to `/v1/models` per run**: validation, `llm` discovery, and `embeddings` discovery for each fixture.
- Twelve integration assertions passed. No chat-completion or embedding request was sent.

The installed `discovery.py` and `extension.json` are byte-identical to the v1.13.5 tag. See [provenance.json](provenance.json), [results.json](results.json), and [test-results.txt](test-results.txt).

## Reproduce

Use Python 3.12 and an isolated virtual environment. Dependency installation requires ordinary internet access; executing the demo only uses loopback.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python run_demo.py
.venv/bin/python -m unittest -v
```

For the exact transitive package versions used in the recorded macOS/Python 3.12 run, install `requirements-lock-python312-macos-arm64.txt` instead. That lock is an environment snapshot, not a promise of compatibility with every OS or Python version. `requirements.txt` fixes the two packages under test, but permits their normal dependency resolution.

`run_demo.py` launches a child with an explicit clean environment, temporary Langflow configuration, telemetry/tracing disabled, and a loopback-only network guard. It sets `NO_PROXY` for the fixture so a system proxy does not intercept local requests. `worker.py` is internal; run the launcher.

## Observed outcomes

Here “validation succeeds” means the actual validation callback returned without raising; no UI save action is being claimed.

| Synthetic response / base URL | Validation callback | Discovery callback |
| --- | --- | --- |
| Valid `data` array; root, `/v1`, or `/v1/` base | Succeeds | Same IDs for both requested model types; requests use `/v1/models` |
| Valid plain list, no key | Succeeds | Sorted IDs, no Authorization header |
| HTTP 200 with malformed JSON | Succeeds | Empty list |
| HTTP 200 with an unrecognized JSON shape | Succeeds | Empty list |
| HTTP 401, 403, or 500 | Raises `ValueError` | Empty list |
| HTTP 302 to our local redirect trap | Raises `ValueError` | Empty list; trap is never requested |

The model names `fixture-chat` and `fixture-embedding` are synthetic labels, not assertions of real model capabilities. Both appear in both discovery results. The bundle tags records with the requested `model_type`; its `tool_calling=true` for an `llm` record is metadata set by the callback, not evidence of a successful tool call.

These results explain why an endpoint-validation success can coexist with an empty picker, and why a discovered ID should not be treated as proof that the selected operation is supported.

## What is replaced, and what is real

The only provider behavior patched is `get_provider_variable_value`, which returns a temporary local base URL and a fixed fake token instead of consulting user variables. The validator receives the same synthetic variables directly. All fixtures and returned model IDs are synthetic.

The extension loader, registry, original callbacks, metadata constructor, SSRF checks, HTTPX client, sockets, and HTTP responses run normally. The fixture server records only request path, method, and boolean checks about the dummy header; it never outputs its value. Before importing the provider, a Python audit hook rejects audited `socket.connect` calls outside this fixture and `getaddrinfo` calls for any host other than its loopback address. It is not an OS sandbox. The final recorded run has zero blocked non-fixture connection or DNS attempts.

The test process keeps SSRF protection and connector validation enabled. It explicitly allows its own literal loopback fixture and uses an exact-host allowlist. This is a setting for this isolated local test, **not advice to relax the policy of a shared or hosted Langflow deployment**.

## Limits

This tests a specific release's provider registration, validation, and discovery behavior. It does not start the complete Langflow server or browser UI, import a workflow, run a model, check credentials against a real service, measure tool/streaming/embedding support, or verify billing. Empty discovery can have other causes; these fixtures are examples, not an exhaustive diagnosis.

The official documentation and source can evolve. Keep the version pairing and actual output with any report of this behavior.

Official references:

- [OpenAI Compatible bundle documentation](https://docs.langflow.org/bundles-openai-compatible)
- [Langflow v1.13.5 release](https://github.com/langflow-ai/langflow/releases/tag/v1.13.5)
- [Versioned discovery implementation](https://github.com/langflow-ai/langflow/blob/v1.13.5/src/bundles/openai-compatible/src/lfx_openai_compatible/discovery.py)
- [Versioned bundle tests](https://github.com/langflow-ai/langflow/blob/v1.13.5/src/bundles/openai-compatible/tests/test_openai_compatible_provider.py)
