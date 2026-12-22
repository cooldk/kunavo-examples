# OpenCode through GoModel on loopback

I operate Kunavo and used Codex to prepare and test this example. The replay runs the OpenCode and GoModel command-line programs. A Python server stands in for the model provider. It returns fixed text and usage, with no live key, inference or billing.

Using a client that speaks the Responses protocol? The [Codex CLI experiment](responses.md) distinguishes a wrong endpoint from an unsupported model. It shares the local gateway build below.

## Map the three names

With a GoModel instance named `kunavo`, check its `GET /v1/models` response using your GoModel key. If you see `kunavo/claude-haiku-4-5` and `kunavo/claude-sonnet-4-6`, this is the corresponding client configuration for a local gateway on port 8080. Merge the `gomodel` entry into your existing `providers` if needed. Set `GOMODEL_KEY` in the environment of the OpenCode process. Keep the Kunavo key on the gateway.

```json
{
  "providers": {
    "gomodel": {
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "http://127.0.0.1:8080/v1",
        "apiKey": "{env:GOMODEL_KEY}"
      },
      "models": {
        "quick": { "modelID": "kunavo/claude-haiku-4-5" },
        "kunavo/claude-sonnet-4-6": {}
      }
    }
  }
}
```

| OpenCode selector | Model sent to GoModel | Model received by the mock |
| --- | --- | --- |
| `gomodel/quick` | `kunavo/claude-haiku-4-5` | `claude-haiku-4-5` |
| `gomodel/kunavo/claude-sonnet-4-6` | `kunavo/claude-sonnet-4-6` | `claude-sonnet-4-6` |

`gomodel` is the local provider ID. Give the gateway its own ID. Reusing `kunavo` mixed the alias with 23 built-in models in OpenCode 2.6.1, even though the gateway allowed only two. The second row needs no `modelID` because the full key under `models` is already the gateway ID.

For one-shot CLI runs, explicit entries worked from a cold start. With just native OpenAI discovery, a separate `models --standalone` listed both IDs but `run --standalone` could fail with `provider.no-route`. Both worked after discovery completed on the same running OpenCode service.

## What changed in OpenCode 2.6.6?

On December 22 we ran the two explicit selector mappings at the top of this page with OpenCode 2.6.6 and the same GoModel v0.2.14 build. Both selected the expected upstream ID. The four rejection cases below still stopped before reaching the simulated model provider. We did not repeat the separate provider-name collision or automatic discovery experiments from 2.6.1.

For the gateway configuration, see [Kunavo’s published GoModel guide](https://kunavo.com/docs/integrations/gomodel). It uses an OpenAI-compatible provider and an explicit allowlist.

## Prepare the two executables

Use Apple silicon macOS with `/usr/bin/sandbox-exec`, Python 3.11+, Git and Go 1.27.5 on PATH. Only setup needs downloads. The replay creates its own configuration and random test keys. It does not require the client configuration above.

1. Use `package/bin/opencode` from [@opencode/cli-darwin-arm64 2.6.6](https://registry.npmjs.org/@opencode/cli-darwin-arm64/2.6.6), or use the earlier 2.6.1 release described below. The replay accepts only the two tested executable hashes.
   - From the [OpenCode 2.6.1 release](https://github.com/anomalyco/opencode/releases/tag/v2.6.1), download `opencode-darwin-arm64.zip`. Check its SHA-256 before extracting. The expected value is `9e7a7088b10584442031523d6881a105f9b8cf290ff2dab3bb1f28ee1876c7b9`.
2. From this directory, fetch the pinned [GoModel 0.2.14 source](https://github.com/ENTERPILOT/GoModel/tree/875099315df9c587d23a5f4b56df99b926af688d) and its Go dependencies, then run the build helper.

```sh
git clone --depth 1 --branch v0.2.14 https://github.com/ENTERPILOT/GoModel.git GoModel
(cd GoModel && GOWORK=off GOTOOLCHAIN=local go mod download)
bash build-gomodel.sh ./GoModel
```

The [stock listener](https://github.com/ENTERPILOT/GoModel/blob/875099315df9c587d23a5f4b56df99b926af688d/run/run.go#L356) binds all interfaces. The helper builds a temporary copy with the listener bound to `127.0.0.1`, the repository's dashboard test fixture and a loopback version stamp. The gateway routing and authentication code is unchanged. The script checks the result against a pinned digest. This test build is for the replay only.

## Replay offline

```sh
python3 -I replay.py /path/to/extracted/opencode ./gomodel-loopback
```

The script verifies both binaries by SHA-256, isolates their home directories and restricts the child processes to local networking with [loopback.sb](loopback.sb). It uses ephemeral ports, a two-model allowlist and a random bootstrap key for the disposable gateway. Use a scoped GoModel client key in an actual deployment.

Both successful calls must deliver the bare model ID and only the provider credential to `POST /v1/chat/completions`. The client must reconstruct `local reply` and report 7 input and 3 output tokens. Four additional calls must stop before the mock provider.

| Control | OpenCode result |
| --- | --- |
| Alias missing its `modelID`, or a media ID outside the allowlist | `provider.invalid-request` |
| Selector absent from the client configuration | `provider.no-route` |
| Wrong gateway key | `provider.auth` |

Only the replay uses the mock. A normal OpenCode session connected to a live gateway can incur charges.
