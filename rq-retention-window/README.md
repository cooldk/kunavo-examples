# RQ uniqueness has a retention window

This small, runnable experiment follows the lifetime of an RQ job ID through queueing, successful execution, retention and deletion. It makes the documented boundary visible: `unique=True` rejects a job while its ID exists; it is not a permanent business-operation deduplication ledger.

I operate Kunavo and prepared this example with AI assistance. The use case is asynchronous API work, but all jobs here only increment a synthetic local counter. No Kunavo key, external API, real customer data or payment is used.

## Reproduce

Requires Python 3.12 and a Redis server executable. The recorded run used RQ 3.1.0, redis-py 8.2.0 and Redis 7.2.10 on macOS arm64.

```sh
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python probe.py --redis-server /absolute/path/to/redis-server
```

The program starts **its own Redis child**, uses a private Unix socket and disables TCP, RDB snapshots and AOF. It does not connect to an existing Redis instance, take a Redis URL or run `FLUSHDB`. It stops only its child and removes its temporary directory in cleanup. The short TTL is allowed to expire against real elapsed time; clocks are not patched.

## Observed result

Every case rejects a second enqueue while the initial job is queued. The first job runs once in a real `SimpleWorker`. After the release boundary, the same ID can be enqueued and the synthetic counter reaches two.

| `result_ttl` | Immediately after successful work | Duplicate while retained | Release boundary tested |
| --- | --- | --- | --- |
| `0` | Job absent | No retained interval to test | Immediate deletion |
| `2` | Job exists with positive Redis TTL | `DuplicateJobError` | Actual expiration |
| `60` | Job exists with positive Redis TTL | `DuplicateJobError` | Explicit `job.delete()` |
| `-1` | Job exists without an expiry | `DuplicateJobError` | Explicit `job.delete()` |

The [recorded output](example-output.json) contains **40 checks**, including isolation and cleanup checks. The two explicit-deletion cases do not claim that an infinite or 60-second TTL expired. The code records the TTL class rather than relying on a rounded TTL remaining exactly equal to its starting value.

For an API that may retry submission after an unknown outcome, retention and business idempotency need separate decisions. An ID that is now absent does not prove the original work never ran. This experiment does not implement a durable idempotency service or prescribe a production retention period.

## Sources and scope

This is a regression-style example of documented behavior, not a newly discovered RQ bug:

- [RQ Unique Jobs](https://python-rq.org/docs/#unique-jobs) defines uniqueness until deletion.
- [RQ queue options](https://python-rq.org/docs/) describes `result_ttl` and distinguishes it from queued `ttl` and `failure_ttl`.
- [RQ results](https://python-rq.org/docs/results/) explains result retention.

Only successful jobs and one `SimpleWorker` at a time are tested. There is no worker crash, Redis restart, concurrency race, scheduler, retry middleware, dependency, cluster or external side effect. Native queue-level duplicate rejection here is not proof of production exactly-once execution. [Source provenance](SOURCE_PROVENANCE.json) records package and source hashes.
