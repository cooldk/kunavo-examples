# Three Kunavo IDs are in the catalog. Why are they missing from OpenCode?

[简体中文](README.zh-CN.md)

I operate Kunavo. I used Codex to check OpenCode's published Linux arm64 builds without a real key, prompt or inference request. These are catalog tests. Kunavo API calls use prepaid credit.

If the local cost plugin skips a newer ID, [compare its rates with a bundled card](https://cooldk.github.io/kunavo-examples/opencode/cache/?model=gpt-6-3-astra). The example runs locally. Leave the actual request ID unchanged.

## Check your version first

Run `opencode --version` and `opencode models --help`. Use the command that your binary supports, from the same project where you need the model. An old catalog can survive an upgrade.

| CLI tested | List models | If the list looks old |
| --- | --- | --- |
| 1.19.6 | `opencode models kunavo` | Run `opencode models kunavo --refresh` and verify the output. This asks for a catalog update. |
| 2.7.0 | `opencode models --standalone` | This uses a private server. Check the full output. Both `--refresh` and a trailing `kunavo` argument exited 1 here. |

Look for `kunavo/claude-opus-5-6`, `kunavo/claude-sonnet-5-6` and `kunavo/gpt-6-3-astra`. Neither fresh install listed Kunavo with no provider credential and no manual entry. Check your [OpenCode setup](https://kunavo.com/docs/integrations/opencode?utm_source=github.com&utm_medium=referral&utm_campaign=oc_models_2136&utm_content=en) locally. Do not paste a key into a report.

## What the CLI showed

We checked the 1 January 2027 UTC [v1 catalog](https://models.dev/api.json), [v2 Kunavo provider](https://models.dev/experimental/v2.0/providers/kunavo.json) and both OpenCode mirrors. All contained the three new IDs. The 26 records included one deprecated ID. The remaining 25 matched the [public chat catalog](https://kunavo.com/pricing.json).

| Isolated input, placeholder credential | 1.19.6 | 2.7.0 |
| --- | ---: | ---: |
| Bundled data, remote refresh off | 16 | 22 |
| Current provider data via a local file | 25 | 25 |
| Explicit second provider | 16 + 3 local | 22 + 3 local |
| Local catalog server returns 200 | 25 | 25 |
| Local catalog server returns 503 | 16 | 22 |

Both CLIs exited 0 on the simulated 503. The [older handler](https://github.com/anomalyco/opencode/blob/v1.19.6/packages/opencode/src/cli/cmd/models.ts#L27-L32) printed “Models cache refreshed” even though the [fetch failed](https://github.com/anomalyco/opencode/blob/v1.19.6/packages/core/src/models-dev.ts#L225-L252). The newer build can also use a [bundled snapshot](https://github.com/anomalyco/opencode/blob/v2.7.0/packages/core/src/models-dev.ts#L1224-L1244). Check the actual IDs. A successful listing does not demonstrate that the account can use them.

## If the catalog is still behind

Check whether your environment sets `OPENCODE_MODELS_PATH`, disables model fetching or uses a custom mirror. A private server can still use cached data. Keep existing settings intact. In a disposable project, use just the example matching your CLI as `opencode.json`:

- [1.19.6](v1.example.json) uses `provider`, `npm` and `options`.
- [2.7.0](v2.example.json) uses `providers`, `package` and `settings`.

These examples use an environment variable reference. For a listing check, use a fresh isolated environment and a dummy value. Run the **unfiltered** `opencode models` on 1.19.6 or `opencode models --standalone` on 2.7.0. Look for `kunavo-local/claude-sonnet-5-6`. The new prefix comes from the local configuration. It cannot confirm a registry update. No manual entry is needed when the built-in provider already shows the IDs you want.

[Reproduce the five cases per version](REPLAY.md) · [Prices and setup in DeepChat or cc-router](https://cooldk.github.io/kunavo-examples/first-chat/)
