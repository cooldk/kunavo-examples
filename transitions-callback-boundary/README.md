# Observe callback failures on each side of a state change

A minimal native **transitions 0.9.3** experiment that raises a synthetic exception at `before`, `on_exit`, `on_enter` and `after`. It records callback order, model state, the outward exception and `finalize_event`'s observation.

The example makes callback failure evidence explicit. Reaching a destination state does not mean every callback completed, and an exception does not undo arbitrary work done before it.

## Reproduce

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

The recorded run used Python 3.12.13 on macOS arm64 and passed **35 checks across five scenarios**. Package installation needs network access; the probe itself uses only local objects and makes no requests.

## Observed result

The synchronous `Machine` has `ready → submitted`, `send_event=True`, `queued=False` and `auto_transitions=False`. Every phase first appends a name to a local list, then raises if selected as the fault point.

| Fault location | Final state | Outward result | Mutations retained |
| --- | --- | --- | --- |
| No fault | `submitted` | `True` | All four callbacks |
| `before` | `ready` | `FixtureFailure` | `before` |
| `on_exit` | `ready` | `FixtureFailure` | `before`, `on_exit` |
| `on_enter` | `submitted` | `FixtureFailure` | Through `on_enter` |
| `after` | `submitted` | `FixtureFailure` | All four callbacks |

No callbacks after the failing phase ran. The configured finalizer ran exactly once in each scenario and observed the current state and exception. Its `event.result` was false in the four failure cases, including those whose model already reached `submitted`.

`submitted` is only a fixture state name. Nothing was actually submitted to an API. The retained side effects are list appends, not a simulation claiming to prove network delivery. This result cannot tell an application whether repeating a remote operation would be safe; durable operation identity and reconciliation need separate design and evidence.

## Scope and credit

This directly illustrates the official [callback execution documentation](https://github.com/pytransitions/transitions#callback-execution), which already describes the state-change boundary and absence of rollback after it. It is not a new bug report. The probe imports the real `Machine` without monkeypatching or reproducing its transition implementation.

It covers the synchronous configuration shown above. It does not test asynchronous, queued, nested, concurrent or persistent machines; a failing finalizer; crash recovery; compensation; or retry behavior. [example-output.json](example-output.json) contains the measured traces. [SOURCE_PROVENANCE.json](SOURCE_PROVENANCE.json) records verification of the official package archive and installed `core.py`.

Disclosure: this example is maintained by a Kunavo operator and was prepared with AI assistance. It is MIT licensed, requires no account or credentials, and makes no paid API calls.
