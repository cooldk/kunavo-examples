# marimo: test the override boundary before running a parameter sweep

Two small, runnable notebooks compute the same slice of synthetic data. They differ only in whether `batch_size` and `offset` share a cell. A programmatic test calls the real `App.run(defs=...)`, records which original cells execute, and compares downstream values with an independent oracle.

This illustrates documented whole-cell override semantics. It is not a new bug, a new configuration API or an editor safety claim. There are no model calls, API keys or paid services.

## Run

Tested with Python 3.12.13 and **marimo 0.26.1**, macOS arm64. All installed versions are pinned in `requirements.txt`.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/marimo check grouped.py split.py
.venv/bin/python probe.py
```

Package installation requires network access. The experiment needs no external service or input file. The recorded run in `example-output.json` passes **48 checks**; both notebooks also pass native `marimo check` with no diagnostics.

## What the fixture actually observes

Both notebooks have `values = [10, 20, 30, 40]`. The default parameters are `batch_size = 2` and `offset = 1`. Their selection cell uses `values[offset:offset + batch_size]`.

| Notebook / override | Original parameter cells executed | Result |
|---|---|---|
| Grouped, no overrides | grouped config | `[20, 30]` |
| Grouped, only `batch_size=1` | no regular cell executed | `IncompleteRefsError`: missing `offset` |
| Grouped, `batch_size=1, offset=2` | grouped config omitted | `[30]` |
| Split, no overrides | both parameter cells | `[20, 30]` |
| Split, only `batch_size=1` | offset cell only | `[20]` |
| Split, only `batch_size=2` | offset cell only | `[20, 30]` |
| Split, only `batch_size=3` | offset cell only | `[20, 30, 40]` |

Every successful run executes the data and selection cells. Even when the override is the same value as the default (`batch_size=2`), the original batch parameter cell is omitted: override presence determines which cell is replaced.

`app.run(defs=...)` is not a dictionary merge into a cell's defaults. It substitutes all definitions produced by any cell that it overrides. The grouped partial case is rejected before any traced regular cell runs. The complete grouped override skips that original config cell; downstream code consumes the supplied definitions.

The split notebook allows the three-entry sweep to override one parameter while evaluating the other parameter's original cell. That can be a useful layout for a programmatic test harness. It is not a universal preference for one-value cells: related settings may intentionally belong together.

## Verification detail

`trace_store.py` is a fixture-only in-memory list. Each original regular cell appends its own name when its body actually executes. The harness clears the trace between runs, checks the exact executed cell set, and checks that selection runs after its dependencies. The regular-cell lists are sorted for stable output, not presented as a scheduler trace.

The small setup blocks import the shared trace module during notebook import. Those setup blocks are **outside** the regular-cell trace; “no regular cells executed” does not mean no module/setup code ran. No library internals are patched or called by the fixture.

For downstream verification, the oracle uses enumeration and index bounds, independently of the notebook's slicing expression. It checks all returned parameter values and all selected items. Errors other than the expected incomplete-ref diagnostic cause the harness to fail.

## Scope and limitations

- Programmatic `App.run` only. No browser, editor, reactive session, cell reactivity timing, `app.embed`, UI interaction, server or exported HTML is tested.
- The sweep performs separate `App.run` invocations. It does not demonstrate incremental recomputation or cache reuse across runs.
- The values and arithmetic are synthetic and unitless; there are no provider prices, usage records or production measurements.
- Grouping determines which definitions must be supplied together. This fixture does not validate an application's parameter types, value constraints, CLI schema or profile serialization.
- The launcher forwards only `PATH`, `TMPDIR` and `LANG`, and sets temporary XDG configuration/cache directories. No inherited API key or `MARIMO_SCRIPT_EDIT` value is passed.
- Common Python TCP connect methods are guarded before third-party imports, with zero attempts observed. This is not an OS network sandbox; it does not cover native sockets, DNS or UDP.

## Existing guidance and source

The [App.run documentation](https://docs.marimo.io/api/app/#marimo.App.run) already describes complete cell-definition overrides. This artifact adds a reproducible grouped-versus-split matrix, actual executed-cell traces and an independent result oracle.

[Discussion #8530](https://github.com/marimo-team/marimo/discussions/8530) covers the wider question of parameter profiles and reactive granularity, including a maintainer's Pydantic/CLI/form pattern. This fixture is narrower: it tests the programmatic override boundary. It is not a replacement for that pattern or a proposed solution to all editor reactivity concerns.

Pinned source [0.26.1 / 9fcf34d611ce4dcd3bac728fdef514499f0e1fe0](https://github.com/marimo-team/marimo/tree/9fcf34d611ce4dcd3bac728fdef514499f0e1fe0):

- [App.run](https://github.com/marimo-team/marimo/blob/9fcf34d611ce4dcd3bac728fdef514499f0e1fe0/marimo/_ast/app.py#L666)
- [Script runner](https://github.com/marimo-team/marimo/blob/9fcf34d611ce4dcd3bac728fdef514499f0e1fe0/marimo/_runtime/app/script_runner.py)
- [Definition override pruning and incomplete-ref check](https://github.com/marimo-team/marimo/blob/9fcf34d611ce4dcd3bac728fdef514499f0e1fe0/marimo/_runtime/dataflow/__init__.py#L174)
- [Upstream Apache-2.0 license](https://github.com/marimo-team/marimo/blob/9fcf34d611ce4dcd3bac728fdef514499f0e1fe0/LICENSE)

Those three installed implementation files were byte-matched with the pinned tag. This independent example is MIT licensed.

Disclosure: maintained by a Kunavo operator with AI-assisted preparation and verification. The experiment runs marimo directly and does not require or evaluate Kunavo.
