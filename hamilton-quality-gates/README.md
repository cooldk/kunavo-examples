# Hamilton data-quality warning versus execution gate

A native, model-free Hamilton regression for one practical distinction: a failed `@check_output` validator can be a warning that still returns a downstream aggregate, or an execution gate that stops that dependent node. Requesting an unrelated output does not validate every input in the module.

This uses actual `Builder`/`Driver.execute`, the built-in Series range validator, and public `NodeExecutionHook` observations. The numbers are synthetic, unitless confidence-like values, **not measured model quality, financial data or a provider evaluation**.

## Run

Tested with Python **3.12.13**, `apache-hamilton==1.90.0` and `pandas==3.1.2`. `requirements.txt` pins the complete tested runtime dependencies.

```sh
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python probe.py
```

Package installation needs internet access; the experiment needs no service, account or model key. It emits JSON with **49 checks**. `example-output.json` is actual recorded output, including the native node lifecycle and validator result for each case.

## Five cases

`flow.py` defines the same range constraint `[0, 1]` under two configurations. The `warn` function omits `importance` and therefore exercises the real default; the `fail` function explicitly sets `importance="fail"`.

| Requested output / configuration | Input | Validator | Result | Aggregate ran? |
|---|---|---|---|---|
| Mean, default warn | `[0.2, 0.7, 0.8]` | passes | mean ≈ 0.5667 | yes |
| Mean, default warn | `[0.2, 1.7, 0.8]` | fails; WARNING | mean = 0.9 | yes |
| Mean, explicit fail | `[0.2, 0.7, 0.8]` | passes | mean ≈ 0.5667 | yes |
| Mean, explicit fail | `[0.2, 1.7, 0.8]` | fails; ERROR | `DataValidationError`, no returned mean | no |
| Unrelated summary, explicit fail | invalid list is supplied | **not executed** | unrelated string | no |

The invalid `1.7` input still has a plausible mean of `0.9`. That is why the experiment checks the validator's own `passes`/row diagnostics and whether the aggregate executed, rather than using “the driver returned a number” as evidence of accepted data.

For the unrelated-output control, only `unrelated_summary` starts. No confidence producer, validator or aggregate starts. This demonstrates selected-subgraph execution; it is not a successful validation of the supplied list.

Assertions check:

- the native exception type or returned output;
- producer/aggregate execution, and native gate failure events;
- validator pass/fail, row count and out-of-range count independently of warning severity;
- the exact validation log level, captured from `hamilton.data_quality.base`;
- every returned mean against a plain Python arithmetic oracle, separate from the dataflow;
- that the unrelated branch does not execute the confidence graph.

## Boundaries

This is a regression for these finite lists, the built-in range validator, the standard synchronous Driver, and Hamilton 1.90.0. It is not a new bug report, a security boundary or a claim about every custom/async validator, missing/NaN values, cache configuration, dynamic execution, distributed runners, or later releases. No blanket “all project data is valid” conclusion follows from one selected output returning successfully.

The parent process creates a temporary home/cache and starts a worker with only `PATH`, `TMPDIR`, and `LANG` when present, plus those temporary paths and a bytecode setting. The fixture does not read API keys or existing user configuration. A common Python TCP connect guard is installed before third-party imports and recorded zero attempts; it is not an OS network sandbox or a claim to cover native sockets, DNS and UDP. The only runtime monkeypatches are that TCP guard; Hamilton validation, execution and hooks are unmodified. Logs are captured through Python logging, not suppressed by replacing validators.

## Source provenance and licensing

The executable source is the published [`apache-hamilton==1.90.0` release](https://pypi.org/project/apache-hamilton/1.90.0/), not an unpinned checkout of main. Its official PyPI wheel has SHA-256:

```text
95e356f7cb23e1a10d44fd0cf5efd3fb36a077b4ccb673950c92005bfdec2ff7
```

`SOURCE_PROVENANCE.json` records the immutable wheel URL and source-file hashes. The installed `function_modifiers/validation.py`, `data_quality/base.py`, `data_quality/default_validators.py` and `telemetry.py` were byte-compared to that wheel. The release's validation code supplies the default warning level, generated validator nodes and fail behavior. Main has additional changes; this fixture does not claim to have tested them.

Hamilton is Apache-2.0 licensed. This original standalone fixture is MIT licensed; upstream implementation is not copied here. The wheel references are for reproducibility and attribution.

Disclosure: I operate Kunavo. This example and its text were prepared with AI assistance (Codex) and checked through real local execution. It has no Kunavo integration, real model result or commercial call to action.
