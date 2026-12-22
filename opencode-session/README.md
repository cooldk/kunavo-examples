# What OpenCode sends again on the fourth turn

[简体中文](README.zh-CN.md)

I operate Kunavo. Codex helped me run OpenCode 2.6.6 against a local Chat Completions receiver. I sent the same four short prompts in two ways. In one run I resumed the session with `--continue`. In the other I started a new session for each prompt.

On turn four, the continued request carried the first three prompts **and** the first three replies. The fresh request carried just the latest prompt among the test markers.

| Turn | Continued session | Fresh session |
| --- | --- | --- |
| 1 | U1 | U1 |
| 2 | U1 A1 U2 | U2 |
| 3 | U1 A1 U2 A2 U3 | U3 |
| 4 | U1 A1 U2 A2 U3 A3 U4 | U4 |

Each U marks a user prompt. Each A marks a synthetic reply. Across the four continued requests, the receiver counted four new prompts, six repeated prompts and six repeated replies. Across the fresh requests it counted four new prompts. [Raw counts and order](observed.csv)

For a multi-turn budget, account for the history each request carries, including past output that returns as input. The marker counts do not measure tokens, cache hits or money. System text and tool definitions can add input even in a new session. Compaction was off in this run. Starting over also loses context.

On December 22 I repeated both four-turn runs on 2.6.7. The output matched the 2.6.6 CSV byte for byte.

## Replay offline

Use Python 3.11 or newer on macOS with the Apple silicon executable from `@opencode/cli-darwin-arm64@2.6.6` or `@opencode/cli-darwin-arm64@2.6.7`. From this directory, point the script at the extracted binary.

```sh
python3 -IB replay.py /path/to/package/bin/opencode > trial.csv
cmp observed.csv trial.csv
```

[The script](replay.py) checks the executable SHA-256 and runs each CLI call under the sibling [loopback-only policy](../opencode-protocols/loopback.sb). Each run gets its own empty profile and workspace, a fake key and the same model, `desk/demo-chat`. It uses `run --standalone`, supplies a title on session creation, and checks one model request and one matching response per turn. It checks session IDs without printing them. The receiver records only synthetic user and assistant markers. No real model, account or paid call is needed.

## Turn counts and token costs

[Compare two session budgets](https://cooldk.github.io/kunavo-examples/opencode/session/). The calculator is separate from the four-turn replay. To illustrate the effect of retained history, try six turns, 80,000 tokens of common project context, 5,000 new input tokens and 1,000 output tokens per turn. Each request sends the common context once. Each earlier question and answer adds another 6,000 input tokens.

With the December 22, 2026 [Kunavo price snapshot](../docs/opencode/session/rates.mjs) for Claude Haiku 5.5, inputs of 85k, 91k, 97k, 103k, 109k and 115k first exceed 100k on turn four. Each of the last three requests uses the long rate on its entire input and output. With no cache reads, writes, compaction, tool calls or retries, that comes to $0.13986 for the conversation. Six separate 85k-input requests cost $0.0378 and lose the earlier answers. The totals describe the assumptions above. Actual requests can differ.

[Calculation](../docs/opencode/session/estimate.mjs) · [Boundary tests](../session.test.mjs) · [Current prices](https://kunavo.com/pricing.json)
