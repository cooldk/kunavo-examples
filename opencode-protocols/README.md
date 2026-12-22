# Choose an OpenCode route for one model

[中文排查指南](README.zh-CN.md) · [Português do Brasil](README.pt-BR.md)

We operate Kunavo. Codex prepared and tested this example using OpenCode v2.6.0, v2.6.1, v2.6.3, v2.6.4, v2.6.6 and v2.6.7 on Apple silicon. The test uses a loopback HTTP server, a placeholder credential and synthetic replies.

In a clean profile for each version, selecting `kunavo/claude-sonnet-4-6` uses Chat Completions. The [OpenCode catalog](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json) also lists Messages. To try both, give just that model a second selector. A provider-wide package change can also reroute your GPT models.

[Check whether a PNG or PDF was sent](attachments.md) when a reply ignores the attached file.

[Check for a separate title request](titles.md) if the CLI exits with a missing model.

## Add a second selector

Merge the following [JSON](opencode.json) into your existing OpenCode v2 settings. The original selector stays available. The alias is local to OpenCode. Its `modelID` is the value the provider receives.

```json
{
  "providers": {
    "kunavo": {
      "models": {
        "sonnet-messages": {
          "modelID": "claude-sonnet-4-6",
          "name": "Sonnet 4.6 (Messages)",
          "package": "@opencode/ai/providers/anthropic-compatible"
        }
      }
    }
  }
}
```

With a configured credential such as `KUNAVO_API_KEY`, check the list with `opencode models --standalone`. All three tested versions reject the older `--refresh` flag. A real prompt can incur charges. The local check below needs no account.

| OpenCode selector | Request path in the replay | Credential header | Model in the JSON body |
| --- | --- | --- | --- |
| `kunavo/claude-sonnet-4-6` | `/v1/chat/completions` | `Authorization: Bearer …` | `claude-sonnet-4-6` |
| `kunavo/sonnet-messages` | `/v1/messages` | `x-api-key` | `claude-sonnet-4-6` |
| `kunavo/gpt-6-2-sol` | `/v1/chat/completions` | `Authorization: Bearer …` | `gpt-6-2-sol` |

OpenCode's built-in provider already supplies the versioned base URL. For this adapter, a custom `settings.baseURL` needs to include `/v1`. The Anthropic SDK in the [Messages guide](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_messages_1217) adds the version itself. Copying that SDK's unversioned host into this adapter would omit `/v1`.

## Try Responses for one GPT model

For example, the built-in `kunavo/gpt-6-2-sol` sends Chat Completions. Merge this separate alias to send Responses with `kunavo/gpt-6-2-sol-responses`. The alias uses the same bearer credential and sends the original model ID to `/v1/responses`.

```json
{
  "providers": {
    "kunavo": {
      "models": {
        "gpt-6-2-sol-responses": {
          "modelID": "gpt-6-2-sol",
          "name": "gpt-6-2-sol (Responses)",
          "package": "@opencode/ai/providers/openai-compatible/responses"
        }
      }
    }
  }
}
```

The [full comparison](../docs/opencode/) covers the four IDs whose catalog entries listed this adapter on December 18, 2026. They are `gpt-6-1-sol`, `gpt-6-1-terra`, `gpt-6-2-astra` and `gpt-6-2-sol`.

## Replay on macOS

Use Python 3.11 or newer and macOS with `/usr/bin/sandbox-exec`. For [v2.6.7](https://github.com/anomalyco/opencode/releases/tag/v2.6.7), [v2.6.6](https://github.com/anomalyco/opencode/releases/tag/v2.6.6) and [v2.6.4](https://github.com/anomalyco/opencode/releases/tag/v2.6.4), use `package/bin/opencode` from the matching `@opencode/cli-darwin-arm64` npm tarball. For [OpenCode v2.6.3](https://github.com/anomalyco/opencode/releases/tag/v2.6.3), [v2.6.1](https://github.com/anomalyco/opencode/releases/tag/v2.6.1) or [v2.6.0](https://github.com/anomalyco/opencode/releases/tag/v2.6.0), extract `opencode-darwin-arm64.zip`. From this directory, pass the path to the extracted executable.

```sh
# Check the three selectors in the first table.
python3 replay.py /path/to/extracted/opencode

# Check the complete comparison from this repository.
python3 replay.py --all /path/to/extracted/opencode
```

The script checks the executable's SHA-256 before launch. It copies the binary into a temporary directory, sets fresh home and data paths, disables remote model fetching and restricts the child process to loopback. Both modes replace the API host with a local address ending in `/v1`.

The default command uses [opencode.json](opencode.json). The `--all` option reads the JSON array in [the comparison table](../docs/opencode/traces.mjs) without running JavaScript. Keep both directories in their repository layout. The script checks 23 built-in selectors, adds 13 Messages and four Responses aliases together and checks those 17 aliases. For example, the table calls the Sonnet alias `claude-sonnet-4-6-native`. Both that name and the shorter `sonnet-messages` above send `claude-sonnet-4-6`. Expect 3 or 40 output lines on success.

Each successful line prints the selector, path, authentication scheme, model and `7+3`. Those seven input and three output tokens come from the fixture. The server sends Chat Completions usage after the final choice, Messages usage across two events and Responses usage in `response.completed`. The check requires exactly one model request per selector, the expected credential header, the expected reply and both counts. Real credentials, tool execution, billing and service availability are outside this check.
