# Check a reasoning total without a real OpenCode session

I operate Kunavo and used Codex to test [Tokscale 4.29.0](https://github.com/junhoyeo/tokscale/releases/tag/v4.29.0) on Apple silicon. This example uses a synthetic step, a frozen price card, and no account data.

The [single step](tok429-minimal.json) has 172,001 fresh input tokens, 100,000 cache reads, 1,400 visible output tokens, and 600 reasoning tokens. The zero in the top-level cost field asks the offline tool to estimate the cost. For this input format, Tokscale reports `totalOutput = 1400` and `totalReasoning = 600`. Add those two fields once to get 2,000 billable output tokens. Some APIs already include reasoning in their completion count. Check how the original counter is defined before applying this calculation elsewhere.

The prompt has 272,001 tokens. That crosses the 272,000-token threshold by one and changes the rates for this whole step. At the [frozen GPT-6.2 Sol rates](tok429-rates.json) the calculation is `(172001 × 1.60 + 100000 × 0.08 + 2000 × 6) / 1000000 = $0.2952016`.

[Try the slider](https://cooldk.github.io/kunavo-examples/opencode/reasoning/) · [简体中文](https://cooldk.github.io/kunavo-examples/opencode/reasoning/?lang=zh) · [한국어](https://cooldk.github.io/kunavo-examples/opencode/reasoning/?lang=ko) · [Português](https://cooldk.github.io/kunavo-examples/opencode/reasoning/?lang=pt-BR)

## Reproduce the six cases

Keep `tok429-minimal.py`, `tok429-minimal.json`, `tok429-rates.json` and `tok-check.py` together. Python 3.11 or newer uses only its standard library. The first command prints independently calculated values with an empty CLI column.

```sh
python3 -IB tok429-minimal.py
```

On macOS arm64 with `/usr/bin/sandbox-exec`, pass the binary from `@tokscale/cli-darwin-arm64@4.29.0` directly. The version string and SHA-256 must match the [tested npm binary](tok429-native.json). Run in a writable scratch folder. The wrapper creates one temporary home per case, writes synthetic session data and a price cache, runs `models --offline --json --no-spinner` without network access, and removes that temporary home. It supplies a recent synthetic timestamp so the CLI can discover the example.

```sh
python3 -IB tok429-minimal.py --cli /path/to/tokscale
```

Compare the [captured rows](tok429-minimal.csv). In three single-step cases, shifting all 2,000 tokens between visible output and reasoning leaves the estimate unchanged. Two smaller steps and a single step with an intentionally incomplete cache give the same lower number for different reasons. The two prompts both fit under the threshold. In the incomplete-cache control, the higher rate is absent. This experiment does not establish which rates a live installation downloaded, what a gateway charged, or how splitting a real conversation would affect the result.

## Full matrix

```sh
python3 -IB tok-check.py /path/to/tokscale tok429-rates.json > replay.csv
```

The [162 recorded results](tok429-results.csv) span nine GPT model IDs, nine token arrangements and two price-cache variants. All 81 complete-price cases agreed with the independent calculation. Of 81 base-only controls, 36 exceeded the threshold and produced lower estimates. The source list was [Kunavo’s public price feed](https://kunavo.com/pricing.json), sampled on December 30, 2026 in Beijing.
