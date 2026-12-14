# Why does Sonnet return 404 with a working API key?

We operate Kunavo. A client can ask for the wrong route or send a model ID that the gateway doesn't recognize. This example lets you see those two failures side by side. It records requests made by two Python SDKs against an in-memory HTTP fixture. No API key, gateway account or paid inference is needed.

## Interactive example

[Open the interactive comparison](https://cooldk.github.io/kunavo-examples/) · [中文交互示例](https://cooldk.github.io/kunavo-examples/#case=1&lang=zh)

For offline use, download the [example folder](../docs/) and open `index.html` in a browser. The six traces are bundled with the page, so you can compare the recorded requests without a server or a key. Switch to 中文 for the Chinese version. Each error has a matching successful control.

- [OpenAPI examples in Chinese](../docs/sonnet-routes-zh.json) cover the models list, Messages, Chat Completions and Responses. The replies are synthetic excerpts. Real inference requests are billable. Keep credentials out of shared workspaces.
- The example website reads a copy of [cases.json](cases.json). Run `node --test site.test.mjs` from this folder after changing the fixtures.

For developers using Kunavo, local top-up options include BLIK in Poland and Pix in Brazil, subject to the checkout options available to you. Adding credit won't fix either of the routing mistakes below.

## Which base URL should I set?

For a gateway serving the two paths shown below, use the **origin** for the Anthropic Python client and **origin plus `/v1`** for the OpenAI Python client. The public URL of a different provider may include a proxy prefix. Preserve that prefix. Check the final path your client actually sends.

| Python client | Base URL in this fixture | Discovery | Inference | First check |
| --- | --- | --- | --- | --- |
| Anthropic | `https://gateway.invalid/v1` | `/v1/v1/models` → 404 | `/v1/v1/messages` → 404 | Remove the redundant `/v1` from the base URL |
| OpenAI | `https://gateway.invalid` | `/models` → 404 | `/chat/completions` → 404 | Append `/v1` to the base URL |
| Anthropic | `https://gateway.invalid` | `/v1/models` → 200 | `/v1/messages` → 404 | The request sent `sonnet` literally. This fixture only accepts an exact ID |
| OpenAI | `https://gateway.invalid/v1` | `/v1/models` → 200 | `/v1/chat/completions` → 404 | The model is listed but unavailable on this endpoint |
| Anthropic | `https://gateway.invalid` | `/v1/models` → 200 | `/v1/messages` → 200 | Working control |
| OpenAI | `https://gateway.invalid/v1` | `/v1/models` → 200 | `/v1/chat/completions` → 200 | Working control |

The SDKs build the URLs and serialize the requests. The [fixture](replay.py) supplies the catalog and the status codes. The same generic error message is returned for all four failures. You can compare the [captured paths, IDs and responses](cases.json) without installing anything.

## Replay the six cases

From this directory, using Python 3.12 in a fresh environment:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m unittest -v
.venv/bin/python replay.py
```

On Windows, substitute `.venv\Scripts\python.exe` for `.venv/bin/python`. Only dependency installation needs a network connection. The example uses a dummy key and HTTPX2 MockTransport. The tests also block DNS and socket connections. Versions tested on December 13, 2026 were [anthropic 2.20.0](https://pypi.org/project/anthropic/2.20.0/), [openai 3.68.0](https://pypi.org/project/openai/3.68.0/) and [httpx2 2.18.1](https://pypi.org/project/httpx2/2.18.1/).

## Check a real request safely

1. Keep only the HTTP method, path, status and requested model ID. Strip credentials, query strings, user messages and private data before sharing a trace.
2. Confirm that your provider supports model discovery for that account and base URL. If the list is paginated, search all pages. A missing entry on one page doesn't rule out an alias.
3. Compare the actual serialized ID with the provider's catalog. Some clients resolve aliases before sending a request. The Python example passes a literal string and does not exercise Claude Code's [model selection](https://code.claude.com/docs/en/model-config).
4. A listed ID alone can't prove that your key can call the selected endpoint. Check permissions and request format. With a live service, a successful inference may be billable. There is no need to retry a failing paid request to run this demo.

For a browser-only check, try Kunavo's [API error diagnoser](https://kunavo.com/tools/api-error-diagnoser?utm_source=github.com&utm_medium=referral&utm_campaign=sonnet_sdk_dec13&utm_content=offline_replay) with a synthetic error first. The live catalog can change, and the fixture makes no assertion about current support or uptime.

Maintained by Kunavo's operator with AI assistance. The [repository license](../LICENSE) covers this example.
