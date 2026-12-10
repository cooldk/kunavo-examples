# Taskiq result waiters and producer outcomes

A small regression fixture for clients that submit a background export and then wait for its result. It distinguishes failure of a **result waiter** from failure of the **registered task** using native Taskiq 0.13.0 execution.

The backend-error behavior is already described in [Taskiq #655](https://github.com/taskiq-python/taskiq/issues/655). This is an independently runnable learning artifact, not a new bug report or an implementation of automatic retries. Its additional controls keep a real producer blocked behind an event, run two concurrent waiters on one handle, and contrast reader failures with a stored task error.

## Run

Tested on macOS arm64 with Python 3.12.13. The Taskiq version is pinned; the complete dependency snapshot used for the recorded run is included separately.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements-lock-python312-macos-arm64.txt
.venv/bin/python -I probe.py
```

Dependency installation needs network access. The probe itself requires no service, broker process, API key, account or model call. It prints deterministic JSON. The recorded run in `example-output.json` passed **37 checks** with no stderr output. A native ERROR log from the intentionally failing task is captured and asserted in the JSON, rather than silently discarded.

## Observed matrix

Every row submits exactly one synthetic task through `InMemoryBroker` and its native `Receiver`. The task is given `[3, 5]`; successful execution returns `8`, an independently specified arithmetic expectation.

| Case | First `wait_result()` | Producer/result observation | Same handle after the observation |
| --- | --- | --- | --- |
| Short waiter timeout | `TaskiqResultTimeoutError` | Producer still blocked; result not ready; concurrent longer waiter still pending | Opening the gate lets both waiters obtain success `8` |
| Readiness-read fault | `ResultIsReadyError`, caused by injected `OSError` | Producer still blocked; result not ready | Opening the gate and re-reading returns success `8` |
| Result-read fault | `ResultGetError`, caused by injected `OSError` | Producer already finished and native result is ready | Re-reading returns the stored success `8` |
| Task raises | Returns a `TaskiqResult`; no waiter exception | Result is ready and `is_err` is true | Explicit `raise_for_error()` raises the stored `ValueError` |

The timeout and readiness-fault cases assert the producer's state **before** opening its gate. The result-read fault is injected only **after** native execution and result storage complete. Each case asserts one producer start and no resubmission. These are observations of this local fixture, not a distributed exactly-once guarantee.

## What is native and what is synthetic

- Native: task registration, `.kiq()`, `InMemoryBroker` → `Receiver` execution, result storage, `wait_result()`, `is_ready()`, exception wrapping and `TaskiqResult.raise_for_error()`.
- Synthetic: the two integers, event gates, intentional task `ValueError`, and one-shot `OSError` injection in a subclass of `InmemoryResultBackend`. The subclass delegates all storage and normal reads to the native backend.
- No Redis, RabbitMQ or other external backend was tested. A reader fault here does not establish any real network outage behavior, connection recovery, retry policy or durability.
- The broker explicitly uses `propagate_exceptions=False` so the failing task is represented by its stored result. That configuration is part of the experiment.
- The sibling waiters share one in-process task handle. This is not a worker cancellation, process restart, multi-worker race or task-retry experiment. Timeout clock changes are not tested.

Four source files from the official PyPI wheel were compared byte-for-byte with the installed package; their hashes and the wheel hash are in `SOURCE_PROVENANCE.json`. Taskiq is MIT-licensed. This fixture is independently authored and does not copy upstream implementation into its executable code.

The probe installs a Python audit hook before importing Taskiq and rejects audited `socket.connect`, `socket.getaddrinfo` and `socket.bind` operations. None occurred in the recorded run. This is a narrow Python-level check, **not an OS network sandbox** or a comprehensive security claim.

Disclosure: maintained by a Kunavo operator and developed with AI assistance. All inputs and injected failures are synthetic. No real model, customer request, paid API, cloud broker or Kunavo compatibility was exercised.
