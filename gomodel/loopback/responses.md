# Which 404 did Codex CLI get?

We operate Kunavo. We used Codex to build this test with a local GoModel gateway. It exercises the Responses protocol. It never contacts a model service.

Starting from a working configuration, change one thing at a time. The two failing requests below both end in HTTP 404 with zero upstream calls. Check the path and the response message before changing model names.

| Change | What the gateway sees | Result | Upstream POSTs |
| --- | --- | --- | --- |
| None | `/v1/responses` with `kunavo/gpt-5-6-sol` | Synthetic reply | 1 |
| Omit the provider prefix in this single-provider fixture | `/v1/responses` with `gpt-5-6-sol` | Synthetic reply | 1 |
| Send an invalid gateway key | `/v1/responses` | 401, invalid master key | 0 |
| Drop `/v1` from the base URL | `/responses` | 404, unknown API endpoint | 0 |
| Request a model outside this allowlist | `/v1/responses` with `kunavo/no-such-model` | 404, unsupported model | 0 |

The upstream mock only accepts a streaming request to `/v1/responses` with a bare model ID and its own random token. It rejects the gateway key in request headers or body. The CLI must write the exact answer `FIXTURE_OK` from the synthetic event stream. A successful status alone does not pass the test.

## Reproduce on Apple silicon

Follow [the local build instructions](README.md) for the pinned GoModel test build and Python requirements. Skip the OpenCode download. Only the GoModel build is shared. From this directory, with Node and npm installed, fetch the versioned Codex executable in a scratch directory:

```sh
client_dir=$(mktemp -d)
(
  cd "$client_dir" &&
  npm pack --ignore-scripts '@openai/codex@0.153.2-darwin-arm64' &&
  tar -xzf openai-codex-0.153.2-darwin-arm64.tgz package/vendor/aarch64-apple-darwin/bin/codex
)
python3 -B codex.py ./gomodel-loopback "$client_dir/package/vendor/aarch64-apple-darwin/bin/codex"
```

Fetching the dependencies needs a network connection. The test itself runs on loopback. It creates a fresh home, config and workspace for each case, starts the CLI in ephemeral read-only mode, and checks the two executable hashes. The native Codex executable is required. The Node launcher on your PATH has a different hash.

## What to check in your setup

For [Codex CLI configuration](https://learn.chatgpt.com/docs/config-file/config-reference), the provider base URL should include the API version segment when the gateway expects that prefix. Codex adds `/responses`. Set `env_key` to the name of the variable holding a gateway-issued client key. Keep the upstream token on the gateway.

The fixture uses one temporary master key for a throwaway local gateway. For a shared service, use scoped client credentials and HTTPS. Prefer the qualified ID returned by your gateway's authenticated model list. This test does not cover two providers exposing the same ID, live model support, cost, tool execution or production access policies.
