# Qdrant local-mode ownership and close/reopen regression

A small, model-free regression for Python applications that keep a persisted `QdrantClient(path=...)` alive and later hand that directory to a fresh process. It exercises the real local client and real temporary on-disk storage. The three vectors and payloads are synthetic.

This is an example of documented local-mode behavior, not a new bug report or a server concurrency benchmark. It is independent of Kunavo's API and does not test compatibility with any model provider.

## Run

Tested with Python **3.12.13**, `qdrant-client==1.20.0`, `portalocker==4.4.2` on macOS arm64. The complete tested dependency versions are in `requirements.txt`.

```sh
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python probe.py
```

Installation needs package access. The experiment itself needs no server, account, model, API key, Docker or external request. It writes only inside a temporary directory and removes it on normal completion. A successful run emits JSON containing **33 checks**; `example-output.json` is the actual recorded run.

## What is checked

| Stage | Native result checked |
|---|---|
| Owner opens one path, creates the collection and writes 3 points | Count is 3 |
| Fresh process opens the same path while owner is alive | Native `RuntimeError` identifying the directory as already in use |
| Another fresh process tries the same path with `force_disable_check_same_thread=True` | Same ownership error; this option is not a path-lock override |
| Owner remains alive after both failed contenders | Still reads count 3 |
| Owner calls `close()` | Reusing that closed client raises the native closed-instance error |
| A new process opens that path after close | Reads the exact persisted IDs, vectors and payloads; Euclidean result order and scores match a separate arithmetic oracle |
| One further fresh process opens after the previous reader closed | Reads the same persisted contents and query result |
| Three independent `:memory:` clients use the same collection name | The first two contain distinct IDs; the third has no collection |

The test does not remove the lock file, disable the lock, sleep until a race happens, or reuse a worker through `fork`. Each contender/reader is a new Python interpreter. The owner waits synchronously for each subprocess and calls public `close()` explicitly.

The thread-check option is intentionally a **negative control**: changing it does not make a persisted directory shareable across simultaneous local clients. For concurrent access, the native error recommends Qdrant server. This fixture does not test that server or prescribe a production deployment.

## Scope and safety of the experiment

- Only synthetic 2-dimensional vectors and fixed labels are stored. A successful reopen proves this normal-close sequence, not crash recovery, durable transactions under power loss, backup correctness or distributed consistency.
- In-memory separation is object-instance behavior, not a tenant security guarantee.
- The SDK worker inherits only `PATH`, `TMPDIR`, and `LANG` when present, plus a temporary home/cache and Python bytecode setting. No credential/configuration files are read by the fixture.
- A guard replaces common Python TCP connect methods **before third-party imports**, in every worker. Zero calls were recorded. This is not an OS network sandbox and does not cover every possible native, DNS or UDP pathway.
- No SDK internals or lock methods are monkeypatched. The sole runtime patches are the documented TCP guard.
- Repeated runs use new temporary storage. There are no writes to an existing Qdrant database.

## Sources and attribution

The relevant installed files were byte-compared with Qdrant client commit `1b5bb8589e5a8c124bcf80164736c7c92370c871`:

- [`qdrant_local.py`](https://github.com/qdrant/qdrant-client/blob/1b5bb8589e5a8c124bcf80164736c7c92370c871/qdrant_client/local/qdrant_local.py): persisted-directory lock, local close behavior and closed-instance checks.
- [`qdrant_client.py`](https://github.com/qdrant/qdrant-client/blob/1b5bb8589e5a8c124bcf80164736c7c92370c871/qdrant_client/qdrant_client.py): public construction and `close()` API.

Qdrant client is Apache-2.0 licensed. This standalone original fixture is MIT licensed; upstream implementation is not copied into this directory. Existing [client-lifetime discussion #768](https://github.com/qdrant/qdrant-client/discussions/768) concerns reusing a client for server requests; this example focuses narrowly on persisted **local-mode** ownership across Python processes and does not add a reply to that answered thread.

Disclosure: I operate Kunavo. This example and its accompanying text were prepared with AI assistance (Codex) and checked against actual local runs. Implementation brief: exercise local directory ownership, explicit close/reopen and isolated in-memory stores with synthetic data, without server access or model calls.
