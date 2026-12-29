# OpenCode 2.7.0 and the model list

I operate Kunavo and used Codex for this test. [Try the comparison](https://cooldk.github.io/kunavo-examples/opencode/startup/) in English, [中文](https://cooldk.github.io/kunavo-examples/opencode/startup/?lang=zh), [한국어](https://cooldk.github.io/kunavo-examples/opencode/startup/?lang=ko) or [português](https://cooldk.github.io/kunavo-examples/opencode/startup/?lang=pt-BR).

I wanted to distinguish a plugin that had not started yet from a gateway that replied to a request for the wrong path. I ran `opencode models --standalone` three times per case and version using fresh macOS arm64 profiles. Each cell below reports the exit code and the number of IDs beginning with `gatewaylab/`. All three repetitions agreed. No real key or inference request was used.

| Local condition | 2.6.7 | 2.7.0 | Mock gateway |
| --- | --- | --- | --- |
| Manual alias, local plugin waits 8 s, discovery disabled | 0 / 0 | 1 / 0 | No request |
| Same alias, plugin waits 0 s, discovery disabled | 0 / 1 | 0 / 1 | No request |
| Alias plus discovery, no added plugin | 0 / 1 | 0 / 1 | One GET, 404 |
| Discovery with no alias or added plugin | 0 / 2 | 0 / 2 | One GET, 200 |

## Read the results in order

1. Capture stderr and the exit code before filtering the output. In the slow case 2.7.0 reported that no plugins were active after five seconds. This is a startup deadline. It does not describe the wall-clock duration of the entire command.
2. A successful exit alone cannot establish discovery. Compare a model ID known only to the gateway with the provider-prefixed list. Check the actual GET on your gateway. Keep authorization headers out of logs.
3. In the 404 case, the one visible entry was the configured alias. For our two successful IDs the mock returned a standard OpenAI-style model list at `/openai/v1/models`. Check [how a path override changes that route](../discovery/README.md).

The timeout case is based on [the upstream report](https://github.com/anomalyco/opencode/issues/67950) and [the change shipped in 2.7.0](https://github.com/anomalyco/opencode/pull/67954). The delay is artificial. A production plugin may behave differently when other plugins are already active.

## Repeat the controlled check

From this repository's root, run `node --test startup.test.mjs` for the saved observations. To run the actual CLI experiment on macOS arm64, use Python 3.11+ and the extracted binaries from the matching `@opencode/cli-darwin-arm64` releases. The [harness](../../../opencode-startup/replay.py) checks the executable digest, uses separate temporary profiles and restricts networking to loopback via sandbox-exec. Review it first. It requires both files and does not download dependencies.

```sh
python3 opencode-startup/replay.py /path/to/2.6.7/opencode /path/to/2.7.0/opencode
```

## A second control for catalog changes

On December 30, 2026, the packaged catalogs with a placeholder key listed 23 and 22 Kunavo IDs respectively. The difference was `gpt-6-luna`. With a saved copy of the [same provider catalog](https://models.opencode.ai/experimental/v2.0/providers/kunavo.json), both listed 22. The Kunavo route is [marked deprecated](https://github.com/anomalyco/models.dev/pull/18158). Neither clean profile listed a Kunavo ID without a key. This comparison concerns the catalog only. A real request also requires valid access and funds.
