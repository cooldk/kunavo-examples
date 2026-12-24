# Does a cache hit change the price tier?

[Run the experiment](https://cooldk.github.io/kunavo-examples/opencode/cache/) · [中文](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=zh) · [日本語](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=ja) · [Português](https://cooldk.github.io/kunavo-examples/opencode/cache/?lang=pt-BR)

I operate Kunavo and prepared this example with Codex. The tool uses invented token counts. Use it to check the arithmetic before opening a real project. It never uploads a session, reads credentials or calls a model.

![Three estimates for a prompt at the price threshold, with one extra cache read, and with a cache read replacing fresh input](cache-read.png)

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
