# Why did my GPT request get Claude cache markers?

Kunavo operator here. We tested OpenCode 2.6.4 against a local Chat Completions receiver. With Claude and GPT behind one custom provider, setting `compatibility.cacheFormat` on the provider also put `cache_control` in the GPT request. If only Claude needs explicit breakpoints, put that setting on each Claude model.

| Where we set `cacheFormat: "anthropic"` | Claude Sonnet 4.6 | GPT-5.5 |
| --- | ---: | ---: |
| Omitted | 0 | 0 |
| Only on Claude | 4 | 0 |
| On the provider | 4 | 4 |

Each number counts **markers in one outgoing request**. In this fixture, a marked request had three message content blocks and one tool definition with `cache_control.type` set to `ephemeral`. The number and position can change with the conversation or available tools. We sent no requests to a live gateway. This experiment cannot establish cache hits, backend compatibility or savings.

## Keep the setting local to a model

Here is the relevant fragment of an OpenCode **2** configuration. Merge the model settings into an existing custom provider under `providers` and retain its URL and credentials. Change the example identifiers to match your gateway. The package sends Chat Completions. Built-in routes and other protocols may already handle caching differently.

```json
{
  "providers": {
    "desk": {
      "package": "@opencode/ai/providers/openai-compatible",
      "models": {
        "claude-sonnet-4-6": {
          "compatibility": { "cacheFormat": "anthropic" }
        },
        "gpt-5.5": {}
      }
    }
  }
}
```

1. Check the [OpenCode prompt caching guide](https://opencode.ai/docs/models/#prompt-caching) and whether your route accepts these fields. If you have a mixed provider, remove the provider-level setting when moving it to individual models.
2. Verify the request shape first. The offline check below uses an explicit title so an extra title request cannot be mistaken for a second chat turn.
3. For real usage, compare the provider's reported cache **reads** on a later turn with an unchanged, sufficiently long prefix. A cache write on its own does not demonstrate reuse. If using Kunavo, see the [cache usage guide](https://kunavo.com/docs/caching?utm_source=github.com&utm_medium=referral&utm_campaign=opencode_cache_1219).

## Repeat all six checks

Clone this repository and run the following in `opencode-cache-scope` on macOS arm64 with Python 3.11+, npm and `sandbox-exec`. Only the package download requires internet access.

```sh
scratch=$(mktemp -d)
(
  set -eu
  cd "$scratch"
  archive=$(npm pack --ignore-scripts --silent @opencode/cli-darwin-arm64@2.6.4)
  tar -xf "$archive" package/bin/opencode
)
python3 -I replay.py "$scratch/package/bin/opencode"
```

[Replay code](replay.py) · [Recorded counts](observed.txt) · [Loopback profile](../opencode-protocols/loopback.sb)

The script checks the binary digest, makes a fresh temporary profile per request and binds the HTTP receiver to 127.0.0.1. It uses a placeholder credential and a fixed reply. It checks the selected model, route, stream, reply, request count and marker locations. No prompts, secrets or client configuration are printed. The fixture and text were prepared with AI assistance and the checks were run locally.
