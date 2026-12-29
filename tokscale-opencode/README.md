# Why the same 300,000 input tokens produced two estimates in Tokscale

[4.29.0 update: visible and reasoning output](reasoning/) · [简体中文](README.zh-CN.md)

We operate Kunavo and used Codex to prepare and test this example. Tokscale [4.27.0](https://github.com/junhoyeo/tokscale/releases/tag/v4.27.0) includes our [fix for ten Kunavo GPT routes](https://github.com/junhoyeo/tokscale/pull/1828).

With a complete rate card, one GPT-6.2 Sol request with 300,000 input and 1,000 output tokens came to **$0.486**. Splitting that workload into two requests of 150,000 input and 500 output tokens each gave **$0.244**. The change in cost comes from crossing the input threshold within a single request.

## What the published CLIs reported

We ran the macOS arm64 binaries offline on synthetic OpenCode records. All four rows below use the same two-tier card. Cache reads, cache writes and reasoning tokens are zero. Each estimate is in USD.

| Requests | Reference | 4.26.1 | 4.27.0 |
| --- | ---: | ---: | ---: |
| 272,000 input + 1,000 output | 0.2216 | 0.2216 | 0.2216 |
| 272,001 input + 1,000 output | 0.4412016 | 0.2216016 | 0.4412016 |
| 300,000 input + 1,000 output | 0.486 | 0.2664 | 0.486 |
| Two × (150,000 input + 500 output) | 0.244 | 0.244 | 0.244 |

Exactly 272,000 uses the standard card. One input token above it selects the higher rates for the whole request. For this [GPT-6.2 Sol route](https://kunavo.com/models/gpt-6-2-sol?utm_source=github.com&utm_medium=referral&utm_campaign=tokscale_427_0038&utm_content=en) the input/output pair changes from $0.80/$4 to $1.60/$6 per million tokens.

**Check which rates are available.** We also tried a synthetic cache with only the standard card. With that cache, both versions estimated $0.244 for the single 300,000-input request. An offline run cannot fill in missing prices. See [Tokscale's offline guidance](https://github.com/junhoyeo/tokscale/blob/v4.27.0/docs/offline.md) for how to refresh a pricing cache.

The [80 paired cases](observed.csv) cover ten model IDs, four workloads and two cache variants. On complete cards, 4.27.0 matched the reference for all 40 cases and 4.26.1 matched 20. Both matched 20 of the 40 base-only cases. We created each cache ourselves to isolate the cost calculation. A complete card in the 4.26.1 column is a controlled input. It does not show what that version would download. This exercise tested neither online catalog parsing nor live billing.

## Audit the records on any platform

With Python 3.11+, run `python3 -IB audit.py` from this directory. It checks the two snapshot digests, the exact set of cases, the request counts and the decimal totals. It reads local files only. A real split can change the prompt or repeat context. These synthetic totals isolate the pricing rule and do not predict savings.

## Replay with no account

Use Apple silicon macOS, Python 3.11 or later and `/usr/bin/sandbox-exec`. In a fresh directory containing [compare.py](compare.py), [rates.json](rates.json) and [observed.csv](observed.csv), retrieve the two public binaries. No npm lifecycle scripts are needed.

```sh
set -eu
for v in 4.26.1 4.27.0
do
  archive=$(npm pack --silent --ignore-scripts "@tokscale/cli-darwin-arm64@$v")
  tar -xOf "$archive" package/bin/tokscale > "tokscale-$v"
  chmod 700 "tokscale-$v"
done
python3 -IB compare.py ./tokscale-4.26.1 ./tokscale-4.27.0 rates.json > actual.csv
diff -u observed.csv actual.csv
```

The runner checks each binary's SHA-256 and version before comparing the two releases. It enforces a local sandbox with networking disabled. Each invocation receives a fresh home directory, synthetic session files and exactly one model's token rates. Do not supply credentials or personal session data. The reference uses decimal arithmetic. CLI estimates are rounded to ten decimal places.

## Verify the source data separately

On December 22, 2026, [three public responses](sources.json) agreed on all ten thresholds and on both sets of input, output, cache read and cache write rates. Tokscale's [cache format](https://github.com/junhoyeo/tokscale/blob/v4.27.0/crates/tokscale-core/src/pricing/models_dev.rs#L216-L240) stores the higher input, output and cache read rates and derives the higher cache write rate from the input price ratio. The estimates above use uncached input only.

To compare against current public metadata, save the three JSON responses below and run [source_check.py](source_check.py) alongside the saved rates. A later catalog change can cause this separate check to differ from the snapshot.

```sh
curl -fsS https://kunavo.com/pricing.json -o pricing.json
curl -fsS https://models.dev/api.json -o models-dev.json
curl -fsS https://models.opencode.ai/experimental/v2.0/providers/kunavo.json -o provider.json
python3 -IB source_check.py pricing.json models-dev.json provider.json
```
