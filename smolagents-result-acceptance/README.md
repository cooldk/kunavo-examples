# smolagents: check completion state and answer content independently

A four-case, provider-free regression fixture for an application consuming `ToolCallingAgent.run(..., return_full_result=True)`.

The observation is already explained in [the October clarification in smolagents discussion #1257](https://github.com/huggingface/smolagents/discussions/1257#discussioncomment-19013916): final-answer checks run on the action-loop path, while the max-steps fallback can return text that has not passed those checks. This example makes the distinction executable. It is not a new bug report or a reproduction of that author's real model run.

## Run

Tested with Python **3.12.13** and **smolagents 1.26.0**. The accompanying requirements file pins the complete dependency set used for the recorded run.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Installation downloads packages. Once installed, the script uses only local scripted model responses: no provider account, API key, live model, external tool, or paid call. Do not run with Python's `-O` option because the checks use `assert`.

`example-output.json` is the recorded output, not a hand-written expectation. The script exits successfully after **14 assertions**. It checks version, the observed four-cell matrix, actual native callback/model-call paths, and parser/type boundaries.

## What the native runtime actually does

The real `ToolCallingAgent`, built-in `final_answer` tool, memory, `final_answer_checks`, fallback path and `RunResult` execute. Only `Model.generate` is scripted. Every case uses `max_steps=1`; the internal check is deliberately disabled in the second case as a control.

The application computes its trusted reference with ordinary Python from the immutable tuple `(1, 2, 3)`: `{"count": 3, "sum": 6}`. This reference is not read back from agent memory or generated observations. The fixture supplies the same input in the task; secrecy is not the boundary.

| Case | Internal check | Native state | Returned content matches reference | Application accepts |
| --- | --- | --- | --- | --- |
| `success_correct` | Passes | `success` | Yes | Yes |
| `success_wrong` | Disabled | `success` | No | No |
| `exhausted_correct` | Rejects the action answer | `max_steps_error` | Yes, from fallback text | No |
| `exhausted_wrong` | Rejects the action answer | `max_steps_error` | No | No |

In each exhausted case, the native model boundary is called twice: one tool-call response and then one fallback text response. The internal answer-check callback runs only once, against the first answer. In `exhausted_correct`, the callback rejects `sum: 999`, but the fallback returns `sum: 6`. The application still rejects it because this example's policy requires successful completion as well as matching content:

```python
content_ok = valid_content(result.output)
state_ok = result.state == "success"
accepted = state_ok and content_ok
```

The validator accepts a dictionary or JSON text with exactly two integer fields. It rejects malformed JSON, extra fields, stringified numbers and booleans. This task is intentionally small enough that the expected answer can be computed independently.

## Boundaries

- All returned answers, including the incorrect number `999`, are synthetic fixture inputs. They say nothing about real model accuracy or any provider's reliability.
- Rejecting every max-steps result is this application's example policy. Other applications may allow independently verified partial results; that policy must be explicit. A `success` state alone is not a proof of semantic correctness.
- This only covers non-streaming `ToolCallingAgent` with one action step, the built-in final-answer tool and no other tools. It does not validate CodeAgent execution isolation, arbitrary exceptions, managed agents, tool side effects, streaming, retries, spending or general-purpose answer correctness.
- The immutable reference is outside agent state in this tool-free fixture. This is not a sandbox for arbitrary Python code. Do not expose trusted reference storage to untrusted code and infer that this example protects it.
- The script guards `socket.socket.connect`, `connect_ex` and `socket.create_connection` **after imports**, and observes zero attempts through those entry points. This is not an OS network sandbox, does not guard imports, DNS/UDP or native libraries, and makes no broader network-isolation claim.

## Pinned source and license

The behavior was checked against tag `v1.26.0`, commit [`12c1bc820eca50ace6f80a21d90426d41d74f845`](https://github.com/huggingface/smolagents/tree/12c1bc820eca50ace6f80a21d90426d41d74f845). The installed wheel's three relevant files matched those source files byte-for-byte:

- [`agents.py`](https://github.com/huggingface/smolagents/blob/12c1bc820eca50ace6f80a21d90426d41d74f845/src/smolagents/agents.py): `run`, `_validate_final_answer`, `_handle_max_steps_reached`, `provide_final_answer`.
- [`models.py`](https://github.com/huggingface/smolagents/blob/12c1bc820eca50ace6f80a21d90426d41d74f845/src/smolagents/models.py): scripted `Model` extension point and message/tool-call types.
- [`default_tools.py`](https://github.com/huggingface/smolagents/blob/12c1bc820eca50ace6f80a21d90426d41d74f845/src/smolagents/default_tools.py): `FinalAnswerTool`.

smolagents is [Apache-2.0 licensed](https://github.com/huggingface/smolagents/blob/12c1bc820eca50ace6f80a21d90426d41d74f845/LICENSE). This original example is MIT licensed; it imports the library rather than vendoring its implementation.

Disclosure: maintained by a Kunavo operator; code and writing were AI-assisted. The example is independent of Kunavo's paid API and requires no Kunavo service or credentials.
