# One Messages endpoint, two JavaScript base URLs

We operate Kunavo and used Codex to write and check this example. Both clients here target the same request, `POST https://api.kunavo.com/v1/messages`. They append different suffixes to a custom base URL.

| Installed client | Set baseURL to | Client adds |
| --- | --- | --- |
| `@anthropic-ai/sdk` 1.22.0, `messages.create` | `https://api.kunavo.com` | `/v1/messages` |
| `@ai-sdk/anthropic` 4.0.122, `createAnthropic` | `https://api.kunavo.com/v1` | `/messages` |

## See the difference locally

Use Node.js 24 in this directory. The install step downloads the locked packages. The test only uses a mock fetch, a dummy key and a host under `.invalid`.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
~~~

We captured the outgoing method, origin, path and model before returning a synthetic reply. The same reply is returned for a wrong path so checking the text alone would miss the bug. The tests also cover a trailing slash.

- If the captured path is `/v1/v1/messages` with the official SDK, remove the extra version from the configured base.
- If it is `/messages` with the AI SDK provider, put `/v1` in its custom base URL.
- If it is already `/v1/messages`, check model access and the error body before changing the URL. Avoid logging API keys or message bodies.

## Why the catalog includes /v1

The [experimental models.dev catalog](https://models.dev/experimental/v2.0/providers/kunavo.json) pairs the Messages base with the named adapter `@ai-sdk/anthropic`. For a Claude model, inspect `api.messages.sdk.aisdk` together with `api.messages.base_url`. That value matches the second row. Chat Completions remains the recommended protocol in the [catalog change](https://github.com/anomalyco/models.dev/pull/16406).

The [AI SDK provider documentation](https://ai-sdk.dev/providers/ai-sdk-providers/anthropic) covers the custom base. The [official TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript) uses a different method. For real calls, consult the [Messages request guide](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=messages_paths_1217). A live request sends input to a remote service and may incur charges.

This check covers URL assembly and synthetic response parsing. It does not verify model availability, upstream reasoning behavior, or billing.
