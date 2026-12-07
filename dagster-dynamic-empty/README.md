# Dagster: empty dynamic fanout, omitted output, and a skipped collector

A real `execute_in_process()` experiment with synthetic, unitless integers. The same `source → keep_item → process → summarize` graph is exercised in four configurations. It records native step events, actual collector calls and output lookup results.

This is a learning fixture for batch workflows, including offline preprocessing for AI applications. No model, API key, worker service, account or paid call is involved. It does not report a new Dagster bug.

## Run

Tested on Python 3.12.13 and Dagster **1.13.32**, macOS arm64. The complete tested dependency set is in `requirements.txt`.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Installation needs network access; execution uses ephemeral instances and in-process execution. The recorded run in `example-output.json` passes **42 checks** with an empty stderr.

## Four cases, four successful jobs

| Source and branch behavior | Collector actually called with | Collector event | Output |
|---|---|---|---|
| Required `DynamicOut`, zero emitted items | `[]` | `STEP_SUCCESS` | `{"count": 0, "sum": 0}` |
| Optional `DynamicOut`, zero emitted items | not called | `STEP_SKIPPED` | absent |
| Two items; optional filter emits only item 2 | `[20]` | `STEP_SUCCESS` | `{"count": 1, "sum": 20}` |
| Two items; optional filter emits neither | not called | `STEP_SKIPPED` | absent |

The values 1 and 2 are synthetic identifiers, and `process` multiplies an accepted value by 10. The sums are unitless toy results, not usage or currency.

The first case has no mapped worker invocations to skip: its source completes with an empty required dynamic collection and its collector receives an empty list. In the fourth case, mapped `keep_item` steps really execute and omit their optional outputs; the corresponding `process[k1]` and `process[k2]` steps are skipped, followed by the collector. These are different execution histories even though both produce zero processed items.

All four job results have `success == True`. For the two skipped-collector cases, `output_for_node("summarize")` raises `DagsterInvariantViolationError`; the fixture records that absence explicitly as `summary_output_present: false` and `summary_output: null`. It does not replace it with the first case's measured zero.

## What the checks establish

The script checks the actual native `STEP_START`, `STEP_SUCCESS`, `STEP_SKIPPED` and `STEP_OUTPUT` evidence, plus a small in-memory trace appended only inside `summarize`. It checks mapped processing, the absence/presence of output and all returned values. Reporting a successful job alone would miss the distinction; reporting only an empty application result would also lose evidence.

This is an executable comparison of existing semantics. Upstream already tests [optional dynamic collect skipping](https://github.com/dagster-io/dagster/blob/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7/python_modules/dagster/dagster_tests/execution_tests/dynamic_tests/test_dynamic_execution.py#L665) and [all fanned-in optional inputs being skipped](https://github.com/dagster-io/dagster/blob/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7/python_modules/dagster/dagster_tests/execution_tests/dynamic_tests/test_dynamic_output.py#L145). This fixture puts the alternatives into one compact, independently runnable matrix rather than claiming a first discovery.

## Boundaries

- In-process execution only: no multiprocess executor, daemon, schedule, sensor, durable IO manager, asset materialization, retry or re-execution behavior is tested.
- A successful job with skipped steps is not classified as an error. Whether the collector must produce a record is an application contract.
- No claim that `.collect()` always runs, always skips, or always returns an empty list is made; these are exactly the four pinned configurations above.
- Step keys are sorted for stable output. This is not a concurrency or execution-order benchmark.
- The launcher forwards only `PATH`, `TMPDIR` and `LANG`, plus a temporary `DAGSTER_HOME`. It never reads or inherits a model API key. Each ephemeral instance is checked to have telemetry disabled.
- Common Python TCP methods are guarded before third-party imports, and zero attempts occurred. This is not an OS network sandbox and does not intercept native sockets, DNS or UDP.

## Source and license

Pinned upstream [1.13.32 / 0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7](https://github.com/dagster-io/dagster/tree/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7). Installed `active.py`, `inputs.py` and `output.py` were byte-matched with the tag.

- [Dynamic completion and skip handling](https://github.com/dagster-io/dagster/blob/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7/python_modules/dagster/dagster/_core/execution/plan/active.py)
- [Dynamic input collection](https://github.com/dagster-io/dagster/blob/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7/python_modules/dagster/dagster/_core/execution/plan/inputs.py)
- [Upstream Apache-2.0 license](https://github.com/dagster-io/dagster/blob/0e2eea84a7e782b8058ca99d1bd9a1d0833c6ff7/LICENSE)

This independent example is MIT licensed. Disclosure: maintained by a Kunavo operator with AI-assisted preparation and verification. It does not measure or require Kunavo, and contains no service signup or purchase step.
