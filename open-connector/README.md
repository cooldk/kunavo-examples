# Find a Kunavo chat model in OpenConnector 1.12.0

We operate Kunavo and used OpenAI Codex to build and test this guide. [中文](README.zh.md) · [日本語](README.ja.md)

[OpenConnector 1.12.0](https://github.com/oomol-lab/open-connector/releases/tag/v1.12.0) ships the [Kunavo provider](https://github.com/oomol-lab/open-connector/tree/v1.12.0/src/providers/kunavo). Sending `sonnet` directly can still produce a 404. Start with `kunavo.list_chat_models` and choose an exact ID.

| Runtime | List action | Chat action |
| --- | --- | --- |
| Self-hosted 1.12.0 with Kunavo bundled | `kunavo.list_chat_models` | `kunavo.create_chat_completion` |
| [1.11.0 with our optional Node host extension](HOST-1.11.md) | `kunavo_local.list_chat_models` | `kunavo_local.ask` |

When upgrading, create a connection for `kunavo`, update grants and check the response shape. The older extension returns `ids` and accepts `secretPrompt`. The built-in actions use model records and a `messages` array. Installing the client SDK alone cannot upgrade a server.

## Try it without an account

From this repository’s root, using Node 24.24.0 and npm, run the following commands.

```sh
cd open-connector/native
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

Installation downloads the pinned packages. The tests use synthetic credentials and intercept all provider traffic. [The SDK check](native/check.mjs) verifies the connection name, malformed responses and a missing ID. [The runtime check](native/runtime-check.mjs) starts two temporary SQLite runtimes, blocks a chat call under a discovery-only policy, and simulates a reply and errors. Expect eight PASS lines. Run the checks in separate processes as shown. The runtime check replaces DNS and Fetch for its process.

## List models on your own gateway

1. In the self-hosted Web Console, open Kunavo and connect a [dedicated key with a spending limit](https://kunavo.com/docs/authentication?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=oc_native_1215&utm_content=setup_en#api-keys). Paste the key without `Bearer`. Validation calls `GET /v1/balance`. The server stores the key. Record the connection name.
2. Under Access, issue a runtime token allowing only `kunavo.list_chat_models` for that connection. **Both actions are marked `read`. The chat action costs money.** Avoid a blanket read grant.
3. Supply `OO_CONNECTOR_URL` (your HTTPS gateway base URL, without `/v1`), `OO_CONNECTOR_TOKEN` (runtime token) and `KUNAVO_CONNECTION` (connection name) through your environment. Keep the provider key and admin token on the server.

From `open-connector/native`, run [the discovery script](native/list.mjs) with `node list.mjs`. It uses the [JavaScript SDK](https://github.com/oomol-lab/connector-sdk#self-hosted-runtime) and prints chat IDs and token limits. The SDK unwraps one envelope, so records are at `result.data`. With raw HTTP, POST `{"input":{}}` to `/v1/actions/kunavo.list_chat_models` with the runtime bearer token and `x-oo-connector-alias`. Records are at `response.data.data` in the decoded body.

If you already use the [separate oo CLI](https://github.com/oomol-lab/oo-cli/blob/main/docs/self-hosted-connector.md), the equivalent discovery commands are below. Start a new shell with the three variables exported. The guards prevent fallback to a hosted account.

```sh
(
  set -eu
  : "${OO_CONNECTOR_URL:?}" "${OO_CONNECTOR_TOKEN:?}" "${KUNAVO_CONNECTION:?}"
  oo connector schema kunavo.list_chat_models
  oo connector run kunavo --action list_chat_models --connection-name "$KUNAVO_CONNECTION" --data '{}'
)
```

## Prepare a chat request locally

[prepareChat](native/discovery.mjs) builds an input object without sending it. Pass the current rows from `discoveryClient(options)()`, one exact ID and a nonempty message. The helper limits output to 32 tokens or the smaller advertised maximum. It rejects missing IDs before any chat request. Direct calls to the native chat action skip this check.

Only after reviewing [rates](https://kunavo.com/pricing) and [retention](https://kunavo.com/legal/privacy), authorize the chat action separately if needed. The connector supports non-streaming chat. A timeout can still be billable. Set SDK `maxRetries` to `0` and check usage before retrying. We found both short fixture messages and replies in SQLite run history with credential encryption enabled. Protect that directory and avoid sensitive inputs. No live inference was tested.
