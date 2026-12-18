# Why do two configured models show up as 23?

Kunavo’s operator tested this with Codex. This independent experiment uses placeholder credentials and the CLI model list. No paid requests are needed.

[Try all four configurations in your browser](https://py.cafe/snippet/streamlit/v1?pycafe-app-view#code=https%3A//raw.githubusercontent.com/cooldk/kunavo-examples/e8c1a10d59bc31028dc6325673311cb4097052a8/opencode-model-filters/app.py). PyCafe runs a pinned copy of this viewer. Allow a moment for Streamlit to load. You can switch cases without installing the CLI or signing in. The setup link uses a campaign tag.

A teammate uses a provider called `team`. You want to show two models on a gateway while keeping your teammate’s entry. Which settings affect everyone else?

We ran a fresh CLI for each row and column on macOS arm64. Each cell counts only entries whose ID starts with `kunavo/`, `desk/` or `team/`, in that order. The same underlying ID can occur in two groups.

| Change | 1.19.6 | 2.6.4 |
| --- | --- | --- |
| Set a two-ID `whitelist` on `provider.kunavo` | 2 / 0 / 1 | 23 / 0 / 1 |
| Move that two-model definition to `desk`, without a whitelist | 16 / 2 / 1 | 23 / 2 / 1 |
| Also set `"enabled_providers": ["desk"]` | 0 / 2 / 0 | 0 / 2 / 0 |
| With the alias, use `"disabled_providers": ["kunavo"]` alone | 0 / 2 / 1 | 0 / 2 / 1 |

The fixture sets a dummy `KUNAVO_API_KEY` in every run. This matters. Moving the block leaves the built-in provider active. Both versions kept the unrelated entry in the last row. Try the change in a copy of your config and update references like `small_model` and any saved selections. We used a legacy configuration to measure migration behavior. The [current schema](https://opencode.ai/config.json) marks several of these fields deprecated. Follow [OpenCode #49986](https://github.com/anomalyco/opencode/issues/49986) for native filtering.

**A shorter list only tells you what the CLI shows.** A server can still accept other model IDs. Use server-side controls to enforce a policy. Also check which provider handles background tasks before putting real credentials in any client.

## Replay the list commands

Use Python 3.11 or newer and macOS on Apple Silicon. The script requires `sandbox-exec` and exact SHA-256 matches. Extract each official package separately using `npm pack` with scripts disabled. The only network step is obtaining the binaries. Run the following from this directory with npm and Python available.

```sh
scratch=$(mktemp -d)
(
  set -eu
  cd "$scratch"
  mkdir v1 v2
  a=$(npm pack --ignore-scripts --silent opencode-darwin-arm64@1.19.6)
  b=$(npm pack --ignore-scripts --silent @opencode/cli-darwin-arm64@2.6.4)
  tar -xf "$a" -C v1 package/bin/opencode
  tar -xf "$b" -C v2 package/bin/opencode
)
python3 -I replay.py "$scratch/v1/package/bin/opencode" "$scratch/v2/package/bin/opencode" > "$scratch/result.jsonl"
```

The harness captures `opencode models` in 1.x and `opencode models --standalone` in 2.x. Inspect [our eight observations](observed.jsonl) recorded on 2026-12-19. Profiles with other credentials, refreshed catalogs or plugins can differ.

## Use the viewer on any OS

Install Streamlit in a virtual environment. The viewer only renders recorded counts. The UI test compares all four settings to the eight captures.

```sh
python -m pip install streamlit==1.49.1
python -m streamlit run app.py
# To run the checks in the same environment
python test_app.py
```

[OpenCode configuration](https://opencode.ai/docs/config/) · [Kunavo OpenCode setup](https://kunavo.com/docs/integrations/opencode) · [MIT license](../LICENSE)
