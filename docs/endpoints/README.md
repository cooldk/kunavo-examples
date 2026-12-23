# Who adds /v1?

[Compare six configurations in your browser](https://cooldk.github.io/kunavo-examples/endpoints/). The page displays recorded paths and makes no API calls. We operate Kunavo and used AI to build and test these examples.

The target in this exercise is a Chat Completions endpoint at `/v1/chat/completions`. A different path may be valid for another service. No status codes or model output are inferred from the paths.

| Client and setting | Setting A → POST path | Setting B → POST path |
| --- | --- | --- |
| DeepChat v1.1.5 and v1.2.0, API Type | OpenAI → `/v1/responses` | OpenAI Completions → `/v1/chat/completions` |
| llama.vscode v0.0.83, Tools model with Chat unset | Host with /v1 → `/v1/v1/chat/completions` | Host only → `/v1/chat/completions` |
| AIPlug 0.2.5, openai-compatible | Host only → `/chat/completions` | Host with /v1 → `/v1/chat/completions` |

## Reproduce the checks

- [DeepChat](../../deepchat-routing/) used a locally built native host and a loopback server. Both API types can load the same catalog. The test server intentionally rejects Responses.
- [AIPlug](../../aiplug-stream/) used the published JavaScript package. After installing the pinned dependencies in that directory, run `node paths.mjs` for the two base URLs. The stub supplies the same reply even on a nonmatching path.
- [llama.vscode v0.0.83](https://github.com/ggml-org/llama.vscode/releases/tag/v0.0.83) adds the Kunavo preset under **Tools models... → Add tools model from OpenAI compatible provider... → Kunavo...**. The [maintainer](https://github.com/ggml-org/llama.vscode/pull/292#issuecomment-8000125989) integrated it directly on the main branch. The earlier proposal used a different menu.

### Verify the llama.vscode setup

The [maintainer’s shortcut](https://github.com/ggml-org/llama.vscode/pull/292#issuecomment-8007498566) starts in the agent chat. Open **… → Add Model From Provider… → Kunavo...**. The [shortcut handler](https://github.com/ggml-org/llama.vscode/blob/29c3a0c0f0f0b1354bde84b2657eb99bec888caa/src/llama-webview-provider.ts#L324-L331) opens the same Tools picker as the longer route above. This is separate from the Chat model settings.

1. Confirm that the installed extension is 0.0.83. Keep `llama-vscode.ai_api_version` at `v1`. The preset sets `https://api.kunavo.com`. The extension adds `/v1/models` for discovery.
2. Use the Tools menu for the preset, even though it [selects records marked as chat](https://github.com/ggml-org/llama.vscode/blob/29c3a0c0f0f0b1354bde84b2657eb99bec888caa/src/constants.ts#L530-L535). Enter the key only in the extension's masked prompt. The Chat, Embeddings and Completion menus omit the preset.
3. [Generate Commit Message](https://github.com/ggml-org/llama.vscode/blob/29c3a0c0f0f0b1354bde84b2657eb99bec888caa/src/git.ts#L14-L27) can use the Tools model when no Chat model is selected and the Chat endpoint is empty. A separate Chat configuration can take precedence. Use a disposable project with invented changes. Live commit generation may send changes to the provider and incur charges.

We compiled the release source, stubbed the editor API and intercepted Axios locally. Of 45 synthetic records built from the December 23 catalog, 23 appeared in the Tools picker. The preset used `GET /v1/models` and `POST /v1/chat/completions` for the commit-message example. A custom base ending in `/v1` yielded the duplicated path shown in the table. We did not run a live editor session.

Hosts are normalized to one name for comparison. These tests used placeholder credentials. We did not contact a live inference service or verify a signed extension build. Live requests can send data and incur charges. For a local check, use invented text and an isolated profile.

Run `node --test endpoints.test.mjs` from the repository root to verify the rendered paths, languages, and links.
