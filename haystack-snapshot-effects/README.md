# Haystack pipeline snapshots and side-effect acknowledgement

A small native Haystack experiment separates **resuming pipeline state** from **deduplicating an effect outside that state**. It uses no model, API key, hosted service or real external write.

The pipeline has three custom components:

```text
Prepare(operation_id) -> SimulatedWrite(operation_id) -> ConsumeReceipt(receipt)
```

`SimulatedWrite` appends a string to an in-memory list. It deliberately fails once either before the append or after the append but before returning a receipt. The real `Pipeline.run()` raises `PipelineRuntimeError`; the fixture captures its real `PipelineSnapshot`, round-trips it through JSON in memory and resumes with `Pipeline.run({}, pipeline_snapshot=...)`.

## Reproduce

Tested with **haystack-ai 3.5.0** and **Python 3.12.13**. The complete dependency set is pinned in `requirements.txt`.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Package installation uses the network. The fixture itself disables Haystack telemetry before import and uses no network service. Do not use Python's `-O` flag: checks use `assert`.

The recorded stdout is `example-output.json`. Three native scenarios execute **11 assertion statements, 27 assertion executions**; the recorded run exits 0 with empty stderr. Each scenario checks the error component, snapshot callback, successful-step preservation, failed-step re-execution, stable operation ID, write count and final receipt.

## Observed results

| Failure point | Receiver deduplicates operation ID? | Writes before resume | Writes after resume |
| --- | --- | --- | --- |
| Before the write | No | 0 | 1 |
| After the write, before acknowledgement | No | 1 | 2 |
| After the write, before acknowledgement | Yes | 1 | 1 |

All three cases show the same framework execution counts after resume:

- `Prepare`: 1 invocation in total; its successful execution is not repeated.
- `SimulatedWrite`: 2 invocations in total; the failed component executes again.
- `ConsumeReceipt`: 1 invocation, after a receipt is successfully returned.

The snapshot records successful visits as `prepare: 1`, `writer: 0`, `consume: 0`. The two post-write cases already contain a simulated effect even though the writer has zero **successful** visits. This is why component-success counts cannot be used as a count of effects already committed by a receiver.

The same operation ID reaches the writer twice because it is carried in the saved input. The protected fixture checks its own receipt dictionary before appending a second record. That check is application/receiver behavior; Haystack does not provide it automatically.

## What this does and does not prove

This is expected recovery behavior for a deliberately failing custom component, not a new Haystack bug. It exercises the real synchronous pipeline, error wrapping, snapshot creation, JSON serialization/deserialization and resume path. It does not monkey-patch those paths.

The effect and receipt dictionary are synthetic and in memory. They stay alive in the same process across resume. This is **not** a durable idempotency implementation, a distributed transaction, a crash-recovery test, or proof of exactly-once behavior. It does not test real model billing, payment, email, concurrent requests, agent-internal pause/resume, async pipelines, pipeline graph edits or changed request payloads. The example has one operation ID and no mutable payload; a real receiver's contract must additionally define payload conflicts, concurrency, durability and retention.

The snapshot callback retains snapshots in memory. A narrowly scoped harness patch redirects Haystack's snapshot-directory helper into a temporary directory so the example does not create a snapshot directory in the user's home. No snapshot content is written to disk. The patch does not change the pipeline scheduler or snapshot contents.

After imports, the harness guards `socket.socket.connect`, `connect_ex` and `socket.create_connection`, and records zero attempted connections through those entry points. That is **not an OS network sandbox** and does not cover import-time connections, DNS/UDP or native libraries.

## Source and license

Pinned source: Haystack `v3.5.0`, commit [`831b8cfa95a250cea2134091986f734666cce47d`](https://github.com/deepset-ai/haystack/tree/831b8cfa95a250cea2134091986f734666cce47d).

The installed wheel matched the pinned source byte-for-byte for:

- [`pipeline.py`](https://github.com/deepset-ai/haystack/blob/831b8cfa95a250cea2134091986f734666cce47d/haystack/core/pipeline/pipeline.py): `Pipeline.run`, component error handling and restoration from a snapshot.
- [`breakpoint.py`](https://github.com/deepset-ai/haystack/blob/831b8cfa95a250cea2134091986f734666cce47d/haystack/core/pipeline/breakpoint.py): snapshot creation and saving.
- [`errors.py`](https://github.com/deepset-ai/haystack/blob/831b8cfa95a250cea2134091986f734666cce47d/haystack/core/errors.py): `PipelineRuntimeError`.
- [`breakpoints.py`](https://github.com/deepset-ai/haystack/blob/831b8cfa95a250cea2134091986f734666cce47d/haystack/dataclasses/breakpoints.py): `PipelineSnapshot` serialization.

Haystack is [Apache-2.0 licensed](https://github.com/deepset-ai/haystack/blob/831b8cfa95a250cea2134091986f734666cce47d/LICENSE). This original example is MIT licensed and imports Haystack rather than vendoring it.

Disclosure: maintained by a Kunavo operator; code and writing were AI-assisted. This free fixture is independent of Kunavo's paid API and does not test its runtime or billing behavior.
