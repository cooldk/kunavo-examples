# LanceDB Embedded: an empty retrieval is not an empty partition

This small regression fixture uses the real LanceDB Embedded Python SDK with hand-written vectors. It tests a retrieval contract that can matter in a RAG application: asking for two matching documents and asking for two global candidates that are subsequently filtered are different operations.

No embedding service, model, API key, account, or paid call is used. The table, tenant labels and vectors are synthetic. This is an executable illustration of documented behavior, not a new bug report or a production incident.

## Run

Tested on Python 3.12.13, LanceDB 0.42.1 and PyArrow 26.0.1 (macOS arm64). `requirements.txt` records the complete installed environment.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python probe.py
```

Installing packages needs network access. The experiment itself creates a temporary on-disk Embedded database and removes it afterward. `example-output.json` is the actual output from the pinned run: **38 checks passed**.

## Experiment

The query is `[0, 0]`. Initially there are four B rows at distances 1, 4, 9 and 16, and two A rows at distances 100 and 121. These are squared L2 distances. Every query explicitly uses `distance_type("l2")` and `bypass_vector_index()`; no index is created. An independent plain-Python oracle computes candidate selection and predicate application from the input records.

| Case | Predicate mode | Candidate limit | Matching A rows in table | Returned IDs |
|---|---|---:|---:|---|
| Initial | prefilter | 2 | 2 | a1, a2 |
| Initial | postfilter | 2 | 2 | none |
| Initial | postfilter | 5 | 2 | a1 |
| Initial | postfilter | 6 | 2 | a1, a2 |
| Append eight closer B rows | prefilter | 2 | 2 | a1, a2 |
| Same append | postfilter | 6 | 2 | none |
| Same append | postfilter | 14 | 2 | a1, a2 |

A separate absent-tenant control returns zero rows and has zero matching rows in the table. That separates actual absence from candidate starvation. The A records, query and predicate are unchanged by the append; only unrelated nearer candidates are added. A fixed overfetch budget that happened to work on the original corpus stops working on the enlarged one.

Both filter modes retain the predicate: the fixture also checks that no B result appears in any A query. The lesson is about result completeness, **not** a claim that postfiltering itself leaks rows. All tenant literals here are fixed synthetic strings; this is not a tenant authorization or SQL-injection design.

## Why keep it as a regression fixture?

The documented pre/post distinction is the starting point. The additional check is corpus mutation: a candidate budget that passes a small fixture can fail after unrelated documents are ingested. You can adapt the independent oracle and append scenario to catch accidentally changed query construction in an application, without invoking an embedding endpoint.

A production service should choose its query contract explicitly. Do not interpret an empty postfiltered response as proof that the corpus has no qualifying rows, and do not remove a required predicate to fill the result set. Counting all matching rows here is a diagnostic control on tiny synthetic data, not a recommendation to add a count to every production query.

## Boundaries

- Exact unindexed search only. There is no ANN recall, index training, hybrid search, reranking, performance or Enterprise validation.
- The all-row budget of 14 is exhaustive for this 14-row fixture. It is not a general overfetch formula, and no finite fixed budget is claimed to guarantee completeness on an arbitrarily growing corpus.
- No security boundary or multi-tenant isolation certification is tested. A caller-controlled metadata predicate is not a substitute for authorization.
- The launcher passes only `PATH`, `TMPDIR` and `LANG` to its child; it does not read or forward any API key environment variable. It creates no HTTP server.
- Common Python TCP connect methods are guarded before third-party imports, with zero attempts observed. This is **not an OS network sandbox** and does not intercept native Rust sockets, DNS or UDP. The actual operations use a filesystem URI; no Enterprise client or embedding function is configured.

## Sources and license

Pinned upstream tag: [LanceDB v0.42.1](https://github.com/lancedb/lancedb/tree/b21c885fcced6deeaa8b13111d09eb06742c1361).

- [Filtering guide: prefiltering/postfiltering and missing matches](https://github.com/lancedb/lancedb/blob/b21c885fcced6deeaa8b13111d09eb06742c1361/docs/web/search/filtering.mdx)
- [Python query implementation](https://github.com/lancedb/lancedb/blob/b21c885fcced6deeaa8b13111d09eb06742c1361/python/python/lancedb/query.py)
- [Upstream Apache-2.0 license](https://github.com/lancedb/lancedb/blob/b21c885fcced6deeaa8b13111d09eb06742c1361/LICENSE)

The installed wheel's `query.py`, `table.py` and `db.py` were checked byte-for-byte against that tag. This independent example is MIT licensed.

Disclosure: maintained by a Kunavo operator with AI-assisted preparation and verification. It exercises LanceDB Embedded directly; it does not measure Kunavo or any model provider's retrieval, cost or reliability.
