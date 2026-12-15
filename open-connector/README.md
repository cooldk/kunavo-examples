# Run a host-side Kunavo provider in OpenConnector 1.11.0

Kunavo’s operator built and tested this example with OpenAI Codex. [中文说明](README.zh.md)

Use this if you embed the Node runtime and control its startup options. It uses the released [customProviders interface](https://github.com/oomol-lab/open-connector/blob/main/docs/headless.md#custom-providers). The service ID is `kunavo_local`. The separate [proposal for a bundled connector](https://github.com/oomol-lab/open-connector/pull/1113) uses different action IDs. Installing the stock app alone won’t add either of these local actions.

## Check the integration offline

Use Node 24.24.0 and npm. Inside this directory, install the pinned dependencies and run the exercise in its own process.

```sh
npm ci --ignore-scripts
npm test
```

Installation downloads packages. The exercise starts three real, temporary OpenConnector runtimes with SQLite and sends local requests to their in-process Fetch handlers. It replaces DNS and HTTP with fixtures before importing the runtime. It needs no account or API key. Keep those replacements in the test process. Never import `check.mjs` into an application.

Expect five PASS lines, including discovery, a rejected video model and a chat request with a synthetic answer. The tests also cover redirection, malformed data and a model disappearing after discovery. These tests do not measure availability, pricing or latency.

**Check local storage too.** We found ordinary prompt and answer fields in the default SQLite action history even with a credential encryption key. With the field names `secretPrompt` and `secretAnswer`, this version recorded `[redacted]` for both in the successful action summary. The test verifies the stored row. Recheck after upgrades. This is a naming convention, not encryption. The caller and provider still receive the text. Logs, backups and third-party systems need separate controls. Use synthetic content for testing.

## Embed it in a dedicated host

Copy [kunavo.mjs](kunavo.mjs) into a Node host using the same package version. Supply isolated storage and your own distinct, securely stored admin token, runtime token and encryption key. Your application supplies `hostOptions` and handles authentication. The policy below applies to the whole runtime, including any other provider. Use a separate instance.

```js
import { createConnectorRuntime } from '@oomol-lab/open-connector'
import { kunavoOnly } from './kunavo.mjs'

const runtime = await createConnectorRuntime({ ...hostOptions, ...kunavoOnly() })
// When the host shuts down, await runtime.close()
```

1. Connect a dedicated, spending-limited key from a trusted backend with the admin token via `POST /v1/connections/kunavo_local/connect/api-key`. The JSON body has one field, `apiKey`. Do not log the body or expose admin routes to a browser. The runtime stores the credential. Validation makes a read-only [balance request](https://kunavo.com/docs/usage?utm_source=kunavo_examples&utm_medium=referral&utm_campaign=connect_1215&utm_content=oc_setup#balance) and returns only the key ID in the provider profile.
2. Take `data.alias` from that response. Send it as `x-oo-connector-alias` with a scoped runtime token to `POST /v1/actions/kunavo_local.list_chat_models`, with body `{"input":{}}`. The IDs in `data.ids` have `kunavo.endpoint` equal to `chat`. A listing does not guarantee access or credit.
3. Stop here for discovery only. To allow billing, check [rates](https://kunavo.com/pricing) and [data retention](https://kunavo.com/legal/privacy) first. Prompts and outputs may be retained for up to 180 days. Recreate the dedicated runtime with `kunavoOnly({ allowPaidChat: true, model: chosenId })` using one reviewed ID. Limit the key’s monthly spend and the host’s request rate. This is a host-wide opt-in. Callers with permission can invoke the action repeatedly. The output limit applies per request. It does not cap total spend. Check automatic recharge settings before enabling this action.
4. With that explicit opt-in, `POST /v1/actions/kunavo_local.ask` accepts `{"input":{"secretPrompt":"Say hello"}}` using the same alias. It checks the catalog again before one non-streaming chat call. It accepts at most 2,000 UTF-16 code units and sets `max_tokens` to 128. It returns text in `data.secretAnswer` only for a nonempty reply with `finish_reason: stop`. Truncated or filtered replies still require a usage check. No history, tools or automatic model switching.

On a 404, compare the exact model ID against discovery again. A gateway or runtime can wrap an upstream error in a different HTTP status. On a timeout, missing answer or 5xx, examine usage before repeating the action. Disable automatic client retries. A request may be billed even if the response is lost.
