# Which limit could block a job?

I operate Kunavo and used Codex to build and check this [interactive example](https://cooldk.github.io/kunavo-examples/balance/). It uses synthetic amounts and never connects to an account. Try [中文](https://cooldk.github.io/kunavo-examples/balance/?lang=zh) or [Bahasa Indonesia](https://cooldk.github.io/kunavo-examples/balance/?lang=id).

In the first example, a wallet shows USD 14. Pending work holds USD 4, leaving USD 10 available. A USD 5 estimate still exceeds the key's remaining USD 3 for this month. A top-up alone won't change the key's monthly limit.

## Read the fields separately

- Compare an estimate with `available_usd`. That field already reflects the holds. Subtracting `reserved_usd` again understates the funds available.
- Compare the same estimate with the `remaining_usd` of each configured ceiling in `api_key.monthly_limit`, `api_key.group_monthly_limit` and `account.monthly_cap`. A shared group can have less left than a single key.
- An explicit `null` for a ceiling means no cap at that level. An omitted or unreadable ceiling leaves the answer uncertain. The [0.1.0 balance reader](https://github.com/cooldk/kunavo-mcp/blob/0e1f90585b55a9001754797f10df2581762843cd/src/balance.ts) omits the group limit. Its empty `unread` list does not establish that the group has no limit.

The lab displays **selected fields** from a [balance response](https://kunavo.com/docs/usage#balance). It uses integer cents for its examples. Live rates may use fractions of a cent. Pending work, concurrent calls and settlement timing can change the result. Only the live service can authorize a request.

## Reproduce

Run `node --test balance.test.mjs` at the repository root. The [tests](../../balance.test.mjs) include the 900 combinations offered by the four examples, all fifteen estimate values and all fifteen hold values. There are separate cases for equal amounts, zero limits, missing fields and unreadable values.

To try the sliders locally, serve the `docs` directory with `python3 -m http.server 8090 --bind 127.0.0.1 --directory docs` and open the `/balance/` path in a browser. This does not need a real response body. Never share a live API key or a customer's balance.

## Seeing these fields in Tidemark

[Tidemark v0.6.7](https://github.com/zbndev/tidemark/releases/tag/v0.6.7) includes the Kunavo provider. In [the simulator](https://cooldk.github.io/kunavo-examples/balance/?example=group#tidemark), change the amount held. The wallet stays at $14 while Available falls. The remaining group limit stays at $2 throughout that example. A top-up alone cannot increase a monthly spending limit.

Use **Add provider → Kunavo** in a trusted Linux or Windows installation. The balance request is free. A normal API key can also authorize paid calls, so use a separate restricted key. The wallet is shared across the account. Avoid posting the results. This page uses synthetic data only. It neither connects to the desktop app nor accepts a key.
