# Two OpenCode selectors for the same Claude model

We operate Kunavo. Codex prepared and tested this example using OpenCode v2.6.0 and v2.6.1 on Apple silicon. The test uses a loopback HTTP server, a placeholder credential and synthetic replies.

In a clean profile for either version, selecting `kunavo/claude-sonnet-4-6` uses Chat Completions. The [OpenCode catalog](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json) also lists Messages. To try both, give just that model a second selector. A provider-wide package change can also reroute your GPT models.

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

With a configured credential such as `KUNAVO_API_KEY`, check the list with `opencode models --standalone`. The v2.6.0 CLI rejects the older `--refresh` flag. A real prompt can incur charges. The local check below needs no account.

| OpenCode selector | Request path in the replay | Credential header | Model in the JSON body |
| --- | --- | --- | --- |
| `kunavo/claude-sonnet-4-6` | `/v1/chat/completions` | `Authorization: Bearer …` | `claude-sonnet-4-6` |
| `kunavo/sonnet-messages` | `/v1/messages` | `x-api-key` | `claude-sonnet-4-6` |
| `kunavo/gpt-6-2-sol` | `/v1/chat/completions` | `Authorization: Bearer …` | `gpt-6-2-sol` |

OpenCode's built-in provider already supplies the versioned base URL. For this adapter, a custom `settings.baseURL` needs to include `/v1`. The Anthropic SDK in the [Messages guide](https://kunavo.com/docs/messages?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_messages_1217) adds the version itself. Copying that SDK's unversioned host into this adapter would omit `/v1`.

## Replay on macOS

Use Python 3.11 or newer and macOS with `/usr/bin/sandbox-exec`. From [OpenCode v2.6.1](https://github.com/anomalyco/opencode/releases/tag/v2.6.1) or [v2.6.0](https://github.com/anomalyco/opencode/releases/tag/v2.6.0), extract `opencode-darwin-arm64.zip`. Pass the path to the extracted executable directly.

```sh
python3 replay.py /path/to/extracted/opencode
```

The script checks the executable's SHA-256 before launch. It copies the binary into a temporary directory, sets fresh home and data paths, disables remote model fetching and restricts the child process to loopback. The temporary configuration adds one setting to the example above, a local replacement for the API host ending in `/v1`.

Each successful line prints the selector, path, authentication scheme, model and `7+3`. Those seven input and three output tokens come from the fixture. The server sends Chat Completions usage after the final choice and Messages usage across two events. The check requires exactly one model request per selector, the expected reply and both counts. Real credentials, tool execution, billing and service availability are outside this check.
