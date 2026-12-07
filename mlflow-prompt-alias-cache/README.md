# MLflow prompt aliases: a cache bypass is not a cache refresh

A local regression fixture for a long-lived prompt consumer and a separate process that promotes a prompt alias. It uses the real MLflow 3.18.0 `MlflowClient` APIs and a temporary SQLite registry, with three independent Python interpreters. No MLflow function is patched, and no LLM is called.

The application question is narrow: after another process changes an alias, what does a warm consumer see, and what does one `cache_ttl_seconds=0` call actually change?

## Observed sequence

Two synthetic prompt templates are registered as versions 1 and 2; `production` initially points to version 1. Cached reads explicitly use a **3600-second TTL**. This is a fixture choice, not a recommendation or the library default.

| Operation | Returned version |
|---|---:|
| Process A warms its alias cache | 1 |
| Process B changes the shared registry alias to version 2; A reads using its cache | 1 |
| A reads with `cache_ttl_seconds=0` | 2 |
| A reads using its cache again | 1 |
| Fresh process C reads the alias | 2 |
| A reads the explicit version-1 URI | 1 |
| A calls the public alias mutator itself, setting version 2; A reads its cache | 2 |

Each returned template is checked as well as its version. The last row is an **invalidation control** in an isolated test registry. It is not a recommendation to give a read-only production consumer permission to mutate aliases just to clear a cache.

In this pinned-version observation, a zero-TTL call bypasses the cache for that call, without replacing the older entry. The separate writer's alias update changes the registry, but does not invalidate another interpreter's in-memory singleton. The same-process public mutator does invalidate that process's entry.

This is expected cache-scope evidence, not a new bug or an assertion that alias updates are broken. The [official prompt-caching documentation](https://mlflow.org/docs/latest/genai/prompt-registry/) explains TTL controls and mutation-triggered invalidation; this fixture makes the process boundary and bypass-versus-refresh distinction executable.

## Run

Tested with Python **3.12.13**, **mlflow-skinny 3.18.0**, SQLAlchemy **2.1.10**, and Alembic **1.20.1**. The full tested dependency set is pinned in `requirements.txt`.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Expected result: [example-output.json](example-output.json), with **24 executed behavior checks**, zero guarded connection attempts, and telemetry disabled in all workers. The checks cover seven prompt reads, a real registry write, independent-process identity, native telemetry disablement, and local storage. They are not 24 independent integration scenarios.

Package installation needs internet access. The fixture run itself starts no HTTP server and makes no network calls. It uses a fresh temporary working directory/database, then closes all three workers and removes their local state.

Only `PATH`, `TMPDIR`, and `LANG` are inherited by workers. The harness adds its own local SQLite tracking/registry URIs, telemetry opt-outs and logging settings; it does not copy keys, cloud settings, proxies, `.env` files or existing MLflow configuration. The API receives only the two synthetic templates in this directory's code.

## Applying the result

Use a fixed version URI when the application needs to reproduce a specific prompt. If a particular read must observe the current registry state, a zero-TTL read can provide that for the tested local backend. Do not treat one such read as a promise that subsequent cached reads have been refreshed. Set the application's cache/rollout policy explicitly, and test the actual server/backend used in deployment.

No TTL expiration was waited for or simulated. No claim is made about simultaneous writers, cross-machine coherence, HTTP registries, browser behavior, cloud-specific backends, prompt metadata consistency, output quality, model routing or cost. This fixture performs sequential operations on one local SQLite registry; it does not test a distributed deployment.

## Source and isolation evidence

Inspected fixed upstream commit [`ba41106d110b67096384da12b6b85473457598db`](https://github.com/mlflow/mlflow/tree/ba41106d110b67096384da12b6b85473457598db), tag `v3.18.0`. Both relevant installed source files were byte-compared with that commit:

- [`MlflowClient.load_prompt` and `set_prompt_alias`](https://github.com/mlflow/mlflow/blob/ba41106d110b67096384da12b6b85473457598db/mlflow/tracking/client.py): cache lookup/write only when TTL is positive; alias mutation invalidates the local cache entry.
- [`PromptCache`](https://github.com/mlflow/mlflow/blob/ba41106d110b67096384da12b6b85473457598db/mlflow/prompt/registry_utils.py): a process-local singleton with TTL storage.

Common Python `socket.connect`, `connect_ex`, and `create_connection` entry points are blocked in every worker before third-party imports. This is a limited guard, not an OS network sandbox; it does not intercept DNS/UDP, native libraries or unrelated subprocess traffic. The run observed no guarded attempts. IPC uses local stdin/stdout pipes. The test uses `select` on process pipes and was validated on macOS; Windows pipe handling is not validated.

MLflow is [Apache-2.0 licensed](https://github.com/mlflow/mlflow/blob/ba41106d110b67096384da12b6b85473457598db/LICENSE.txt). This original consumer fixture is MIT licensed and does not vendor library implementations.

Disclosure: maintained by the operator of Kunavo with AI assistance. No Kunavo account, model endpoint, paid API or real key is needed or exercised.
