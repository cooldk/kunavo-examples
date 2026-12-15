# Why one Django `on_commit()` callback sent two requests

We operate Kunavo and used AI to help write and test this experiment.

One signup registers one callback. SDK retries are disabled. The HTTP transport still sees two successful requests. The clue is where `COMMIT` appears in Django’s SQL log.

## Reproduce the double send

Run these commands from this directory in a POSIX shell with Python 3.12. Once the packages are installed, all tests run offline with in-memory SQLite, synthetic signups and an in-process HTTP transport. No server, account or API key is needed.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m django test commit_lab.tests.CommitTests.test_one_captured_callback_can_send_twice \
  --settings=commit_lab.settings --debug-sql -v 2
```

The [signup service](commit_lab/signup.py) asks for one onboarding tip when it creates a new row. The fake endpoint numbers each response. Look for these three statements in the SQL output, abbreviated here.

```sql
UPDATE "commit_lab_signup" SET "tip" = 'Tip 1' ...
COMMIT
UPDATE "commit_lab_signup" SET "tip" = 'Tip 2' ...
```

## The helper ran the callback early

Here’s a shortened version of the deliberate mistake in our [`TransactionTestCase`](commit_lab/tests.py). The outer `atomic()` performs a real commit.

```python
with transaction.atomic():
    with TestCase.captureOnCommitCallbacks(execute=True) as callbacks:
        register("signup-A", "indexes", self.sdk)

    self.assertEqual(len(callbacks), 1)
    self.assertEqual(len(self.attempts), 1)

self.assertEqual(len(self.attempts), 2)
```

`register()` has its own `@transaction.atomic` decorator. Inside the outer block it releases a savepoint, leaving the callback pending. Then the capture helper calls the function as it exits. In [Django 5.2.20](https://github.com/django/django/blob/5.2.20/django/test/testcases.py#L1497-L1528) and [6.1.4](https://github.com/django/django/blob/6.1.4/django/test/testcases.py#L1509-L1540), that leaves the original callback on the connection. When the outer transaction commits, Django restores autocommit and calls it again.

Choose the test class according to what you want to learn.

- **Did this branch register a callback?** Use [`TestCase.captureOnCommitCallbacks()`](https://docs.djangoproject.com/en/5.2/topics/testing/tools/#django.test.TestCase.captureOnCommitCallbacks). Inspect the list after the context exits. `TestCase` wraps the test in a transaction that rolls back. Set `execute=True` to exercise the callback inside that transaction. Keep the capture context outside any savepoint you intend to roll back.
- **When will the request leave my code?** Use [`TransactionTestCase`](https://docs.djangoproject.com/en/5.2/topics/testing/tools/#django.test.TransactionTestCase) and leave out the capture helper. Check for zero requests inside the outer block, then one after it exits. [Django’s transaction rules](https://docs.djangoproject.com/en/5.2/topics/db/transactions/#performing-actions-after-commit) also explain why a rolled-back savepoint drops its callbacks and why registration in ordinary autocommit mode runs immediately.

Here’s the control in `TransactionTestCase`. Tuple unpacking checks that exactly one attempt reached the transport.

```python
with transaction.atomic():
    register("signup-A", "indexes", self.sdk)
    self.assertEqual(self.attempts, [])

(attempt,) = self.attempts
self.assertTrue(attempt.autocommit)
```

## Three ways to get two requests

Run all 11 tests, including the rollback controls.

```sh
.venv/bin/python -m django test commit_lab --settings=commit_lab.settings -v 2
```

The OpenAI Python SDK builds each request. Our handler for [`httpx.MockTransport`](https://www.python-httpx.org/advanced/transports/#mock-transports) records the JSON body and `transaction.get_autocommit()` on each attempt, then returns a scripted response. The tests distinguish these cases even though each pair has identical request bodies.

| Cause | HTTP statuses | Autocommit during each attempt |
| --- | --- | --- |
| Executing the captured callback before a real commit | 200, 200 | False, True |
| Registering the same work twice | 200, 200 | True, True |
| Allowing [one SDK retry](https://github.com/openai/openai-python/blob/v2.54.0/README.md#retries) after a simulated outage | 503, 200 | True, True |

The request assertion covers `POST /v1/chat/completions` with `model` and `messages`, the basic shape shown in [Kunavo’s Chat Completions guide](https://kunavo.com/docs/chat?utm_source=github.com&utm_medium=referral&utm_campaign=django_commit_1216&utm_content=django_on_commit). The signup reference stays out of the prompt. The transport intercepts requests to `demo.invalid`, so these counts tell us nothing about provider execution or billing.

## One row can also mean zero tips

In `test_failure_after_commit_leaves_a_gap_on_replay`, retries are off and the callback receives a 503. The callback runs synchronously, so the caller gets an exception **after the signup has committed**. Replaying the same reference finds the existing row. The `created` guard suppresses a new callback, leaving the tip blank.

If that work must survive a crash, store a pending job in the same transaction as the signup. Have a worker retry it and record the outcome. A crash after a remote success but before recording it can still cause a duplicate. Use a stable idempotency key where the receiving service supports one. `on_commit()` alone provides no exactly-once guarantee.

## Tested versions

The default [requirements](requirements.txt) pin Django 5.2.20, OpenAI 2.54.0 and HTTPX 0.29.0. For Django 6.1.4 and OpenAI 3.69.1, install [requirements-sdk3.txt](requirements-sdk3.txt) in a fresh environment. That SDK uses [HTTPX2](https://pypi.org/project/openai/3.69.1/), pinned here to 2.18.1. Both sets passed on Python 3.12.16 and 3.14.11.
