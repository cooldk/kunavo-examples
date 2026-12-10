# Local JSONL exports and fsspec transaction boundaries

Six small native `LocalFileSystem` experiments show what happens to a JSONL destination **before transaction exit, after commit/abort, and on a later ordinary write**. This is useful when an exporter writes request-usage rows and a producer stops partway through a batch.

The append behavior is already reported in [fsspec #2471](https://github.com/fsspec/filesystem_spec/issues/2471). This example adds complete/partial JSONL observations and full-snapshot `wb` controls. It is not a new defect discovery or an upstream fix.

## Actual result on fsspec 2026.9.0

| Mode and producer outcome | Destination before transaction exit | Destination afterward | Exception |
|---|---|---|---|
| `ab`, normal exit | Contains new row already | Contains new row | Native `AttributeError` on commit |
| `ab`, synthetic abort after complete row | Contains new row already | Contains new row | Native `AttributeError`; producer abort in context |
| `wb`, full snapshot, normal exit | Original row only | Original + new row | None |
| `wb`, full snapshot, synthetic abort | Original row only | Original row only | Original producer abort |
| `ab`, synthetic abort after partial row | Includes partial JSON | Invalid JSONL remains | Native `AttributeError`; producer abort in context |
| `wb`, partial new snapshot, synthetic abort | Original row only | Original valid JSONL | Original producer abort |

A later ordinary `wb` write on each same filesystem instance is visible in all six cases. This is recorded separately from whether the failed transaction preserved its destination.

The complete append-abort case leaves **valid JSONL containing uncommitted application data**. Parsing the file successfully is therefore a separate check from whether an aborted batch was published. The partial-row case makes the other failure mode visible.

## Reproduce

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py > actual-output.json
```

The recorded run used Python 3.12.13 on macOS arm64. All 44 checks passed. Compare with [example-output.json](example-output.json), which includes exact bytes, hashes, JSONL validity, native exception type/message/context, and follow-up write visibility.

Each case uses a fresh filesystem instance and temporary directory. The harness exercises unmodified fsspec transaction/open/commit/discard code. The producer abort and records are synthetic; token integers are fixture data, not observed usage or model pricing. No credentials, API or model calls are involved. A Python audit hook rejects `socket.connect`, `socket.getaddrinfo` and `socket.bind`; it is not an operating-system network sandbox.

## Scope

Only one writer and the `file` backend were tested. The `wb` case constructs a small complete replacement in memory. It does not establish concurrent-writer safety, crash durability, multi-file atomicity, cross-filesystem rename behavior, or any cloud backend's guarantees. It is a bounded positive control, not a general replacement for transactional storage or an append-rollback fix.

[SOURCE_PROVENANCE.json](SOURCE_PROVENANCE.json) records the official wheel digest and installed-source comparisons. The fixture is MIT licensed; fsspec retains its upstream BSD license and is not vendored.

Disclosure: maintained by the Kunavo operator; this fixture and documentation were AI-assisted. No Kunavo account or key is required.
