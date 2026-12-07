# BentoML streaming: headers, body messages, and SSE frames

A small protocol regression fixture for an application that exposes generator output to an SSE client. It uses a real BentoML 1.4.40 `Service.to_asgi()` application, its lifespan and request handling, and the real `httpx-sse` parser. The generated content is two fixed strings; no model or Kunavo API is called.

In this fixture, all three generator endpoints return `Content-Type: text/event-stream; charset=utf-8`. That response header does not establish that the body contains SSE events:

| Native endpoint | Observed body | Events decoded by `httpx-sse` |
|---|---|---:|
| `AsyncGenerator[str]` with raw text | Two text values concatenated | 0 |
| `AsyncGenerator[Delta]` with Pydantic objects | Two JSON objects concatenated | 0 |
| `AsyncGenerator[str]` with explicit SSE frames | `id:`, `event:`, JSON `data:` and a blank line for each event | 2 |

These counts hold when replaying the recorded body as the original nonempty ASGI messages, as one coalesced chunk, and as single-byte chunks. The explicit frames preserve both event IDs, event names, and the exact Unicode/newline-bearing JSON data. This is a checked application-level framing recipe, not a new bug report or a claim about real model behavior.

## Reproduce

Tested with Python **3.12.13**, BentoML **1.4.40**, HTTPX **0.29.0**, httpx-sse **0.4.3**, Pydantic **2.14.4**, and Starlette **1.10.0**. `requirements.txt` pins the full tested environment; dependency wheels may differ by operating system.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Dependency installation needs package-index access. The fixture run itself makes no external requests, opens no HTTP listener, and needs no API key. It re-execs itself with only `PATH`, `TMPDIR`, and `LANG` inherited, isolating it from existing provider keys, proxies, tracing exporters, and BentoCloud environment configuration. Temporary `BENTOML_HOME` storage is removed afterward; the user's existing BentoML store is not used. Telemetry is disabled before third-party imports.

The checked output is in [example-output.json](example-output.json): **32 behavior checks pass**, including a wrong-content-type negative control, and zero guarded socket-connection attempts. These are 32 executed checks across three native responses and nine parser replay cases, not 32 independent integration tests.

## What to take away

If your consumer is an SSE client, explicitly define the event framing contract. For this fixture the entire producer format is:

```python
for item in PAYLOAD:
    data = Delta(**item).model_dump_json()
    yield f"id: {item['seq']}\nevent: delta\ndata: {data}\n\n"
```

JSON serialization keeps newlines inside the payload escaped. The event separator remains the blank line after `data:`. The sample does not add a model-specific `[DONE]` convention or promise replay/resume behavior merely because it sends IDs.

Record body bytes and test them with the intended client. An HTTP status or content-type assertion alone would pass for all three endpoints. A client that treats each network read as a complete event would also miss the fragmentation boundary being tested here.

## Evidence and limits

- **Native:** three decorated methods, BentoML's service lifespan, ASGI request dispatch, response serialization, response headers and body messages. No BentoML function is monkey-patched.
- **Synthetic:** two text payloads and the parser replay's coalesced/single-byte chunk plans. A captured ASGI body message is not a TCP packet. HTTPX's in-process ASGI transport collects the response body; this is not a time-to-first-token, backpressure, proxy or disconnect measurement.
- **Parser:** actual `httpx-sse` `EventSource.aiter_sse`, rather than a fixture-written SSE parser. A separate negative control confirms that it rejects `text/plain`, even when the body is correctly framed.
- **Network guard:** common Python `socket.connect`, `connect_ex` and `create_connection` entry points are blocked before third-party imports. This is not an OS sandbox and does not intercept DNS/UDP, native networking or unrelated subprocess traffic. The observed run made zero guarded attempts.
- **Not tested:** a browser's EventSource, real HTTP/2/TCP intermediaries, incremental delivery timing, reconnect/Last-Event-ID storage, keepalives, cancellation, multiple workers, authentication, model output quality, provider compatibility, usage or billing.
- Results are pinned-version observations, not a guarantee that every future BentoML release or custom serializer has the same behavior.

## Sources

Inspected upstream commit [`0aa1aea52b63b82100ff93675eff25f6428fb841`](https://github.com/bentoml/BentoML/tree/0aa1aea52b63b82100ff93675eff25f6428fb841), tagged `v1.4.40`. The installed files used here were byte-compared with the fixed source:

- [`APIMethod.__attrs_post_init__`](https://github.com/bentoml/BentoML/blob/0aa1aea52b63b82100ff93675eff25f6428fb841/src/_bentoml_sdk/method.py): default stream media type.
- [`IODescriptor.to_http_response`](https://github.com/bentoml/BentoML/blob/0aa1aea52b63b82100ff93675eff25f6428fb841/src/_bentoml_sdk/io_models.py): strings pass through; object chunks use the selected serializer.
- [`JSONSerde`](https://github.com/bentoml/BentoML/blob/0aa1aea52b63b82100ff93675eff25f6428fb841/src/_bentoml_impl/serde.py): object serialization.
- [`ServiceAppFactory`](https://github.com/bentoml/BentoML/blob/0aa1aea52b63b82100ff93675eff25f6428fb841/src/_bentoml_impl/server/app.py): native lifespan and API dispatch.
- [BentoML streaming guide](https://docs.bentoml.com/en/latest/build-with-bentoml/streaming.html); [httpx-sse](https://github.com/florimondmanca/httpx-sse).

BentoML is [Apache-2.0](https://github.com/bentoml/BentoML/blob/0aa1aea52b63b82100ff93675eff25f6428fb841/LICENSE). This original fixture is MIT licensed; it imports the upstream packages and does not vendor their implementations.

Disclosure: this example is maintained by the operator of Kunavo, with AI assistance. Kunavo is not required to run it; no account, paid service or real API key is used.
