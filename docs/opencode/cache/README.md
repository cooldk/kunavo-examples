# Does a cache hit change the price tier?

[Run the experiment](https://cooldk.github.io/kunavo-examples/opencode/cache/) · [中文](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=zh) · [日本語](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=ja) · [Português](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=pt-BR)

I operate Kunavo and prepared this example with Codex. The tool uses invented token counts. Use it to check the arithmetic before opening a real project. It never uploads a session, reads credentials or calls a model.

![Three estimates for a prompt at the price threshold, with one extra cache read, and with a cache read replacing fresh input](cache-read.png)

## Why can the plugin skip a model that the gateway lists?

The plugin and the provider catalog are separate snapshots. A skipped step has no estimate. It can still have a real cost. On 2 January 2027 we checked the [public chat prices](https://kunavo.com/pricing.json). Three newer IDs matched older cards for fresh input, output, cache reads and standard writes, including the thresholds, upper rates and context and output limits.

| New ID in the lab | Card to select in the v0.1.0 command palette |
| --- | --- |
| [claude-opus-5-6](https://cooldk.github.io/kunavo-examples/opencode/cache/?model=claude-opus-5-6) | claude-opus-5-5 |
| [claude-sonnet-5-6](https://cooldk.github.io/kunavo-examples/opencode/cache/?model=claude-sonnet-5-6) | claude-sonnet-5-5 |
| [gpt-6-3-astra](https://cooldk.github.io/kunavo-examples/opencode/cache/?model=gpt-6-3-astra) | gpt-6-2-astra |

To simulate one price across **all** eligible loaded steps, choose **Reprice loaded steps with one Kunavo model** and select the matching card. The automatic total in v0.1.0 still skips the new ID. A mixed session needs separate per-step reconciliation. Never replace the ID in a live request based on these price matches. For a missing entry in OpenCode itself, [check the model list](../../../opencode-kunavo-refresh/).

With GPT-6.3 Astra, 172,000 fresh tokens, 100,000 cache reads and 2,000 generated tokens give $0.59840000. One more cache read changes the whole step to $1.18080032. Replacing one fresh token with a read keeps the total at the boundary and gives $0.59839696. Both the URL and CSV retain the newer model ID. In the CSV, the snapshot column for those three rows of the table above records the date of the price comparison.

GPT-6 Luna is retained for historical calculations. It was absent from the public chat price list on 2 January. Confirm availability before funding a new task.

## Repeat the calculation

Use Node.js 22.22 or later in this repository. No package installation is required.

```sh
node --test cache-lab.test.mjs
node docs/opencode/cache/run.mjs
node docs/opencode/cache/run.mjs gpt-6-sol 0
node docs/opencode/cache/run.mjs claude-sonnet-4-6 100000
```

The second argument after the script is the initial cache read count. It must be an integer between zero and one less than the starting input length. The default example uses 100,000 cached tokens.

- **A** starts at the model's threshold. A model without tiered pricing uses a reference length that fits its context.
- **B** keeps the same fresh input and adds one cached token. Test the new total against the threshold.
- **C** keeps B's read count and removes one fresh token. Total input returns to A's value.

All three use 1,900 visible output tokens, 100 reasoning tokens and no cache writes. The CSV gives USD to eight decimals. The plot uses the unrounded bucket estimates at that precision.

## Scope and sources

The release's [cost.js](https://github.com/cooldk/opencode-kunavo-cost/blob/v0.1.0/cost.js) and [rates.js](https://github.com/cooldk/opencode-kunavo-cost/blob/v0.1.0/rates.js) are included byte for byte under their MIT license. Tests pin both file hashes. This is the December 23, 2026 snapshot of the [public prices](https://kunavo.com/pricing.json). Other providers can use different counters, tiers, retention periods and discounts. A real cache stores blocks and prefixes. These are boundary tests, not a claim that a model will return exactly one cached token on demand.

To inspect an existing OpenCode 2.6.7 session, see the [TUI plugin](https://github.com/cooldk/opencode-kunavo-cost#install). Check that it appears in the command palette before using slash commands. The setup guide link in the browser carries a campaign tag but no cache count or prompt. The simulation itself runs locally.

## Regenerate the chart

From this directory, with librsvg's `rsvg-convert` installed, run `node plot.mjs | rsvg-convert -o cache-read.png`.
