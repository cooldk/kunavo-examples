# Why 1,024 and 13,312 can both be correct input counts

Maintained by Kunavo’s operator with AI assistance. These are synthetic counters from an offline test. The code runs with Python 3.9+ and its standard library.

A dashboard import can turn **13,312** input tokens into **25,600** by adding two counters that were already included. The name `input_tokens` is not enough to choose an equation. Look at the contract for the endpoint that emitted it.

## Reproduce it

Run from the repository root. No keys, packages or network calls are needed.

```sh
python3 agent-cost-audit/reconcile.py
python3 -m unittest discover -s agent-cost-audit -p 'test_*.py'
```

The [fixture](usage_views.json) represents one hypothetical request three ways. The script returns **one** attempt that [audit.py](audit.py) can consume.

```json
{"cache_read": 8192, "cache_write": 4096, "output": 512, "uncached_input": 1024}
```

| View | Reported input | Read | Written | How to recover ordinary input |
|---|---:|---:|---:|---|
| Native Claude Messages | 1,024 | 8,192 | 4,096 | Use the ordinary input field directly |
| Kunavo Chat Completions for Claude | 13,312 | 8,192 | 4,096 | 13,312 − 8,192 − 4,096 |
| Kunavo Usage API bucket | 13,312 | 8,192 | 4,096 | 13,312 − 8,192 − 4,096 |

The three views agree on 1,024 ordinary input tokens. The 512 output tokens bring the combined token count to 13,824. Treating each view as a separate attempt would triple the estimate.

## Check the contract before importing

- [Anthropic’s cache accounting](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) splits ordinary input, cache reads and writes. A five-minute and one-hour write breakdown partitions the same writes. The example rejects a disagreement between the breakdown and the flat counter.
- [Kunavo’s two response formats](https://kunavo.com/docs/caching?utm_source=github.com&utm_medium=referral&utm_campaign=cache_views_dec14#response) use different input fields. For Claude via Kunavo Chat, the full prompt includes both subsets. Cache-write reporting is a gateway extension. Check other providers independently.
- A [Kunavo Usage API row](https://kunavo.com/docs/usage) aggregates a time interval. The fixture assumes one isolated success and no errors in the matching interval, model and key scope. Even equal counters cannot establish that two records refer to the same request. Match that scope before comparing. A real multi-request bucket requires aggregation first.

## What failed in the test

Change `cached_input_tokens` in the bucket from 8192 to 8191 and `cache_write_tokens` from 4096 to 4097. The total input remains 13,312. A check on the total alone passes even though the two categories can have different prices. The script flags both fields.

The tests also cover all 81 combinations of 0, 1 and 8192 in the four disjoint counters. These are arithmetic boundary tests, not claims about which prompt sizes trigger caching.

The checker requires **explicit** counters. In our local adapter test, a zero cache read or write could be omitted from the Chat response. The checker deliberately stops on missing data. Fill a zero only after confirming what absence means for that adapter and version. Start with a copy of the fixture and replace only the numbers. Avoid recording prompts, headers or keys.

For live accounting, use the final usage for a completed request and the billed ledger. This example does not add streaming snapshots, infer token prices, or reconstruct the amount a provider charged.
