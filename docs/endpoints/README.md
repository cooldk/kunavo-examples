# Who adds /v1?

[Compare six configurations in your browser](https://cooldk.github.io/kunavo-examples/endpoints/). The page displays recorded paths and makes no API calls. We operate Kunavo and used AI to build and test these examples.

The target in this exercise is a Chat Completions endpoint at `/v1/chat/completions`. A different path may be valid for another service. No status codes or model output are inferred from the paths.

| Client and setting | Setting A → POST path | Setting B → POST path |
| --- | --- | --- |
| DeepChat v1.1.5 and v1.2.0, API Type | OpenAI → `/v1/responses` | OpenAI Completions → `/v1/chat/completions` |
| llama.vscode #292, Chat endpoint | Host with /v1 → `/v1/v1/chat/completions` | Host only → `/v1/chat/completions` |
| AIPlug 0.2.5, openai-compatible | Host only → `/chat/completions` | Host with /v1 → `/v1/chat/completions` |

## Reproduce the checks

- [DeepChat](../../deepchat-routing/) used a locally built native host and a loopback server. Both API types can load the same catalog. The test server intentionally rejects Responses.
- [AIPlug](../../aiplug-stream/) used the published JavaScript package. After installing the pinned dependencies in that directory, run `node paths.mjs` for the two base URLs. The stub supplies the same reply even on a nonmatching path.
- [llama.vscode](https://github.com/ggml-org/llama.vscode/pull/292) used the proposed build at `445de5a` with Axios interception, a synthetic diff and a stubbed VS Code API. See the [commit-message flow](https://github.com/ggml-org/llama.vscode/blob/445de5a1b86c0bd9b4522eae7881bb264b5816a4/src/git.ts#L14-L80). The preset supplies the host. The first case in the table feeds a custom host ending in /v1 to the request builder. Keep `llama-vscode.ai_api_version` at `v1`.

Hosts are normalized to one name for comparison. These tests used placeholder credentials. We did not contact a live inference service or verify a signed extension build. Live requests can send data and incur charges. For a local check, use invented text and an isolated profile.

Run `node --test endpoints.test.mjs` from the repository root to verify the rendered paths, languages, and links.
