# Which Claude-Mem features are enabled?

We operate Kunavo and built this check with OpenAI Codex. It works on the upstream v17.7.0, v17.8.0 and v17.9.0 sources without a Kunavo account. [日本語の手順と検証結果](README.ja.md)

In all three releases, disabling conversation signals alone leaves local transcript storage enabled. With normal observation on, the following five configurations give different results. Each value describes a decision in source code. Actual storage or an extra request also depends on the turn.

| Settings | Observation | Local transcripts | Extra analysis |
| --- | --- | --- | --- |
| Defaults | On | On | On |
| Observation off | Off | Off | Off |
| Only extra analysis off | On | On | Off |
| Only transcripts off | On | Off | Off |
| Both optional features off | On | Off | Off |

## Reproduce locally

Read [the script](check-turns.mjs) before running it. Use Node 24 on macOS or Linux from this directory. Set `root` to a clean [v17.9.0](https://github.com/thedotmack/claude-mem/tree/e742e7ea67f766ebf113d8417b385bb94ccaed90) source tree, or use the first command in the [Japanese guide](README.ja.md) to fetch just four files. The check verifies their hashes before evaluating the three decision functions. Use a real Node executable in place of a version manager shim.

```sh
(
  set -eu
  test -n "$root"
  node_bin=$(command -v node)
  env -i "$node_bin" --permission \
    --allow-fs-read="$root/src/shared/SettingsDefaultsManager.ts" \
    --allow-fs-read="$root/src/shared/observer-capture.ts" \
    --allow-fs-read="$root/src/services/worker/transcript-capture.ts" \
    --allow-fs-read="$root/src/services/worker/conversation-observation.ts" \
    check-turns.mjs "$root"
)
```

The check never starts a worker, reads settings from your home directory, opens a session or calls a model. It cannot tell you which profile is running. Turning off the two optional features still allows regular observations and summaries. Review your sharing and retention policy before enabling capture.
