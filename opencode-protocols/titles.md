# OpenCode exited with “Model unavailable”. Why did my server see a request?

I operate Kunavo. With Codex I tested OpenCode 2.6.7 on Apple silicon using only a loopback server. Our synthetic prompt was a short marker. No credentials or paid model were needed.

A renamed model can leave two selectors in very different states. In the first two rows below, the selected chat model was missing, but OpenCode could still resolve a separate model for a session title. The title request contained the marker. A command exiting with status 1 does not tell you how many requests were made.

| Selected chat model | Title setup | Exit | Chat POSTs | Title POSTs |
| --- | --- | ---: | ---: | ---: |
| Missing | Valid `small_model` | 1 | 0 | 1 |
| Missing | Valid `agents.title.model` | 1 | 0 | 1 |
| Missing | Default | 1 | 0 | 0 |
| Valid | Any of the three configurations | 0 | 1 | 1 |
| Missing | Explicit `--title` in all three configurations | 1 | 0 | 0 |
| Valid | Explicit `--title` in all three configurations | 0 | 1 | 0 |

Each result describes a single run. The [12 recorded cases](titles-267.csv) use fresh profiles. A title request was identified by the title instruction in the body, independent of request order. The actual billing policy of a remote provider was outside this test.

## Reproduce without a provider account

On Apple silicon macOS, use Python 3.11+ and `package/bin/opencode` from [@opencode/cli-darwin-arm64 2.6.7](https://registry.npmjs.org/@opencode/cli-darwin-arm64/2.6.7). Run from this directory.

```sh
python3 -IB titles.py /path/to/package/bin/opencode > observed.csv
diff -u titles-267.csv observed.csv
```

The [script](titles.py) verifies the binary hash before running the CLI, uses a new empty profile for each case and limits the client to loopback with the sibling [macOS sandbox policy](loopback.sb). It runs `opencode run` with a synthetic prompt. It never needs your actual project, prompts or credentials.

## What to check in a real migration

Check the requested selector and the title model separately. If you already have a title, pass it explicitly to a one-off run. To check reachability without paying for a test generation, inspect the model list and compare the IDs first. When comparing gateway logs, count calls separately and avoid copying raw prompts or keys into a public issue.

We [reported the behavior](https://github.com/anomalyco/opencode/issues/73176) on 2.6.4. The project merged its [upstream fix](https://github.com/anomalyco/opencode/pull/73178) after [2.6.7 was published](https://github.com/anomalyco/opencode/releases/tag/v2.6.7). The table applies to that release. Recheck newer builds before drawing conclusions.

[Compare API paths](https://cooldk.github.io/kunavo-examples/opencode/) · [Estimate history costs separately](https://cooldk.github.io/kunavo-examples/opencode/session/)
