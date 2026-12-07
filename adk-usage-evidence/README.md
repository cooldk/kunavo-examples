# ADK event usage: partial, missing, zero, and interrupted

A small model-free experiment for application authors who consume Google ADK `Runner` events. It runs **the real ADK `LlmAgent`, `Runner`, and `InMemorySessionService`** with a scripted `BaseLlm`, then checks six synthetic response shapes. It does not connect Kunavo or any model service.

Maintained by the Kunavo operator and prepared with AI assistance. This example is MIT-licensed. It is an independent integration experiment, not an official Google sample, a bug report, or a billing guarantee.

## Run

Requires Python 3.11 or newer; tested with Python 3.12.13, `google-adk==2.16.0`, `google-genai==3.7.0`.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
OTEL_SDK_DISABLED=true .venv/bin/python probe.py
```

Dependency installation downloads public packages. The probe itself uses no credentials. After dependency imports, it guards the common TCP connection paths (`connect`, `connect_ex`, `create_connection`) and uses only in-memory synthetic input. This guard is not an OS network sandbox and does not intercept DNS or UDP APIs. It makes no paid inference call and has no product account requirement. Do not run Python with `-O`: that disables its assertions.

A successful run prints JSON with `assertions_passed: 15`. These cover the six Runner scenarios and two defensive checks for an empty event collection and a standalone error event. See [the captured output](example-output.json). The expected synthetic interruption is captured in the JSON; ADK's corresponding error log is suppressed only for this local demonstration.

## Observed with these versions

| Synthetic model response | Runner observation | Application accounting choice |
| --- | --- | --- |
| Final usage `(10, 3, 13)` | One completed response and one saved model event | Keep the reported 13 total tokens |
| Final explicit `(0, 0, 0)` | One completed response | Preserve a reported zero; it is not missing usage |
| Final `usage_metadata=None` | One completed response | Usage stays unknown, not zero |
| Final prompt count 10, other counts absent | One completed response | Keep prompt 10; output and total stay unknown |
| Two partials with totals 11, 12, then final total 13 | Three streamed events, only the completed event saved | Don't add cumulative partial hints to the final total: naïve summation produces 36 |
| Partial with total 11, then scripted exception | Partial plus an error event; the error event is saved | No completed model response. Mark the attempt unresolved; don't convert its partial hint into a final usage record |

The interruption case is easy to miscount: the error event has no `partial` flag, so `not event.partial` alone matches it. In this fixture, selecting a completed model response also excludes `error_code` and requires content. A persisted event count of one does not establish that the model completed or that usage was reported.

These are observations of a **scripted model boundary**, not evidence that a particular service sends cumulative usage on partial chunks. They demonstrate how application-side aggregation handles the shapes if presented with them. They do not diagnose an ADK defect.

## Deliberate limits

- `outcome` is a label for these scripted scenarios and defensive checks, not a general settlement algorithm.
- Each scenario contains exactly **one** model call. The example rejects multiple completed responses instead of silently collapsing tool loops, agent delegation, retries, or parallel branches. A production ledger needs stable request/response identity and deduplication.
- `reported` means the three selected token-count fields are present. It does not establish complete cache, thought, audio, tool, or provider-specific accounting. No cache/thought counts are folded into a price here.
- No prices, discounts, rounding, invoice, or billing endpoint are used. `billed_cost_usd` is `null` for every scenario, including explicitly zero tokens. Token evidence alone does not establish a zero dollar invoice.
- An interrupted local stream does not establish whether a remote request ran or was charged. This probe deliberately records an unresolved attempt and does not retry it.
- The memory session is not a durable accounting store. This experiment does not validate database replay, multi-process concurrency, request cancellation, or provider adapters.

The wider [Kunavo examples repository](https://github.com/cooldk/kunavo-examples) has separate accounting and protocol fixtures. Its examples are distinct from Kunavo's prepaid API service. No service is required for this experiment.

## Source contract used

The tested package release tag is [`v2.16.0`](https://github.com/google/adk-python/tree/90c839560905a36eb5bf592744408ce88fe1954e). The relevant contracts are [`BaseLlm.generate_content_async`](https://github.com/google/adk-python/blob/90c839560905a36eb5bf592744408ce88fe1954e/src/google/adk/models/base_llm.py), [`LlmResponse.partial` and `usage_metadata`](https://github.com/google/adk-python/blob/90c839560905a36eb5bf592744408ce88fe1954e/src/google/adk/models/llm_response.py), and [the model-response finalizer](https://github.com/google/adk-python/blob/90c839560905a36eb5bf592744408ce88fe1954e/src/google/adk/flows/llm_flows/core/_finalizer.py). The result table comes from running this probe, rather than inferring behavior from documentation alone.
