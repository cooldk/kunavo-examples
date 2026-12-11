# Validate stream values at the consumption boundary

A small **beartype 0.23.1** experiment contrasting a decorated generator factory with explicit scalar validation of each consumed item. The fixtures are synthetic `Decimal` values; they are not prices, usage records or customer bills.

The contract accepts finite nonnegative `Decimal` values and preserves `None` as unknown. It rejects nonfinite values, negatives, booleans and numeric strings. A known zero stays distinct from unknown.

## Reproduce

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

The recorded run used Python 3.12.13 on macOS arm64 and passed **19 checks**. Installing the dependency needs network access; the probe itself makes no network requests and requires no credentials.

## Observed result

The decorated factory has a `Generator[Amount | None, None, None]` return annotation. Calling it leaves the body unexecuted. Exhausting the resulting generator yielded all eight fixtures, including invalid values. That return annotation alone did not enforce the yielded-value contract in this experiment.

The consumer then calls the decorated scalar function `accept_amount` for every item:

| Input fixture | Scalar validation |
| --- | --- |
| `Decimal("0")` | Known zero |
| `Decimal("2.5")` | Known positive value |
| `None` | Unknown, preserved |
| `Decimal("NaN")`, `Decimal("Infinity")`, `Decimal("-1")` | Rejected |
| `True`, `"2.5"` | Rejected; no coercion |

The example reports two known values, one unknown and five rejected values. Its known subtotal is `2.5`; it does not report that subtotal as a complete total. A separate fail-fast consumer stops on the third item and explicitly closes its generator in `finally`; the fourth item is never consumed. Error output contains only exception class names, not exception text that might include input data.

## Scope and credit

This is an executable application example, not a new beartype bug report. It uses the documented [scalar `Annotated`/`Is` validator](https://github.com/beartype/beartype/blob/main/docs/api_vale.md) and the [decorator's parameter/return checking model](https://github.com/beartype/beartype/blob/main/docs/faq.md). Explicitly checking every consumed item is work proportional to the number of items. This example makes no constant-time whole-stream claim and does not characterize all collection checking, import hooks, asynchronous generators or other beartype versions.

The probe uses native beartype calls without monkeypatching or copied runtime logic. [example-output.json](example-output.json) records the actual run; [SOURCE_PROVENANCE.json](SOURCE_PROVENANCE.json) records the official wheel hash and selected installed source comparisons. It does not test a production gateway or billing system.

Disclosure: this example is maintained by a Kunavo operator and was prepared with AI assistance. It is MIT licensed, runs locally without a Kunavo account, and does not call the paid Kunavo API.
