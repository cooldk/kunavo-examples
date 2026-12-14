# One token at the boundary

We operate Kunavo. We prepared this example with AI assistance and checked the results in SQLite and JavaScript. The requests are synthetic. No tokens were purchased or generated for the test.

[Interactive lab](https://cooldk.github.io/kunavo-examples/tiers/) · [日本語](https://cooldk.github.io/kunavo-examples/tiers/?lang=ja) · [中文](https://cooldk.github.io/kunavo-examples/tiers/?lang=zh)

## Reproduce

From the repository root, use the SQLite CLI for the query. Node 22+ and Python 3.10+ with the standard sqlite3 module run the comparison tests. No package install or API key is needed.

```sh
sqlite3 -header :memory: < tier-audit/two-requests.sql
node --test tier-audit/verify.mjs
```

| Run | Input split | Total output | Estimated USD |
| --- | --- | ---: | ---: |
| A | 100,000 + 100,000 | 2,000 | 0.01470000 |
| B | 99,999 + 100,001 | 2,000 | 0.04410028 |

Both runs use the same token totals. If all you have is a session total, you cannot tell which run occurred. Keep one row per call. Choose the tier **before** summing estimated costs. If using payment data, keep the currency, price version, model ID and rating timestamp too.

## Interpreting these values

The example uses our public [price sheet](https://kunavo.com/pricing) for `claude-haiku-5-5` as of 15 December 2026 in UTC+8. In this specific schedule, a prompt above 100,000 tokens puts the **whole request**, including the output, on the long tier. Each request generates 1,000 tokens. Check how your own provider defines a tier before adapting the SQL.

We take fresh input and output only. The query multiplies token counts by microdollars per million tokens, then sums integer picodollars. The last column is for display. Keep intermediate products and totals within signed 64-bit limits when using SQLite. The browser uses BigInt. Neither estimate includes caching, retries, fees, discounts, tools or billing rounding.

The [snapshot](../docs/tiers/prices.mjs) contains three entries and a SHA-256 digest for the source file. To check current rates, press **Check public rates**. The browser fetches only our [public feed](https://kunavo.com/pricing.json), without credentials or the numbers in the controls. If a model disappears, the unit or threshold changes, or validation fails, the dated snapshot stays available. Download the exact SQL for your selection from the lab.

## Check your implementation

- Compare the boundary, one token below and one token above.
- Test an output price that changes by a different factor from the input price.
- Include a one-rate control. Moving tokens should have no effect on this model.

To preview locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs` and visit [the lab](http://127.0.0.1:8000/tiers/).
