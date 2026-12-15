import json
import os
from dataclasses import dataclass
from unittest.mock import patch

import openai
from django.db import transaction
from django.test import TestCase, TransactionTestCase

from .models import Signup
from .signup import register, schedule_tip, write_tip

# The two pinned SDK versions accept different HTTP client types.
if openai.__version__.startswith("3."):
    import httpx2 as httpx
else:
    import httpx


class CancelSignup(Exception):
    pass


@dataclass
class Attempt:
    method: str
    url: str
    body: dict
    autocommit: bool
    status: int


class ObserveRequests:
    def setUp(self):
        super().setUp()
        self.attempts = []
        self.next_status = 200
        # Keep any local SDK credentials or custom headers out of this experiment.
        env = {k: v for k, v in os.environ.items() if not k.startswith("OPENAI_")}
        self.enterContext(patch.dict(os.environ, env, clear=True))
        self.sdk = openai.OpenAI(
            api_key="mock-only",
            base_url="https://demo.invalid/v1",
            max_retries=0,
            http_client=httpx.Client(
                transport=httpx.MockTransport(self.respond), trust_env=False
            ),
        )
        self.addCleanup(self.sdk.close)

    def respond(self, request):
        status, self.next_status = self.next_status, 200
        self.attempts.append(
            Attempt(
                request.method,
                str(request.url),
                json.loads(request.content),
                transaction.get_autocommit(),
                status,
            )
        )
        if status == 503:
            return httpx.Response(
                503,
                headers={"retry-after-ms": "1"},
                json={"error": {"message": "Simulated outage", "type": "server_error"}},
            )
        n = len(self.attempts)
        return httpx.Response(
            200,
            json={
                "id": f"reply-{n}",
                "object": "chat.completion",
                "created": 1,
                "model": "lab-model",
                "choices": [
                    {
                        "index": 0,
                        "finish_reason": "stop",
                        "message": {"role": "assistant", "content": f"Tip {n}"},
                    }
                ],
            },
        )


class CallbackTests(ObserveRequests, TestCase):
    def test_replaying_a_reference_registers_one_callback(self):
        with self.captureOnCommitCallbacks() as callbacks:
            pk = register("signup-A", "indexes", self.sdk)
            self.assertEqual(register("signup-A", "indexes", self.sdk), pk)

        self.assertEqual(len(callbacks), 1)
        self.assertEqual(self.attempts, [])
        self.assertEqual(Signup.objects.get().tip, "")

    def test_savepoint_rollback_discards_only_the_inner_callback(self):
        with self.captureOnCommitCallbacks(execute=True) as callbacks:
            register("signup-A", "indexes", self.sdk)
            with self.assertRaises(CancelSignup), transaction.atomic():
                register("signup-B", "migrations", self.sdk)
                raise CancelSignup
            self.assertEqual(self.attempts, [])

        self.assertEqual(len(callbacks), 1)
        (attempt,) = self.attempts
        self.assertFalse(attempt.autocommit)
        self.assertEqual(
            attempt.body["messages"][0]["content"], "Give one tip about indexes."
        )
        row = Signup.objects.get()
        self.assertEqual((row.reference, row.tip), ("signup-A", "Tip 1"))

    def test_capture_inside_the_block_can_send_before_a_rollback(self):
        # Deliberately misplaced helper. It runs the callback on context exit.
        with self.assertRaises(CancelSignup), transaction.atomic():
            with self.captureOnCommitCallbacks(execute=True):
                register("signup-A", "indexes", self.sdk)
            self.assertEqual(len(self.attempts), 1)
            raise CancelSignup

        self.assertFalse(Signup.objects.exists())
        self.assertEqual(len(self.attempts), 1)


class CommitTests(ObserveRequests, TransactionTestCase):
    def test_one_captured_callback_can_send_twice(self):
        # Deliberate mistake. A real commit still has the original callback.
        with transaction.atomic():
            with TestCase.captureOnCommitCallbacks(execute=True) as callbacks:
                register("signup-A", "indexes", self.sdk)
                self.assertEqual(self.attempts, [])

            self.assertEqual(len(callbacks), 1)
            self.assertEqual([a.autocommit for a in self.attempts], [False])
            self.assertEqual(Signup.objects.get().tip, "Tip 1")

        first, second = self.attempts
        self.assertEqual(first.body, second.body)
        self.assertEqual([first.status, second.status], [200, 200])
        self.assertEqual([first.autocommit, second.autocommit], [False, True])
        self.assertEqual(Signup.objects.get().tip, "Tip 2")

    def test_inner_savepoint_release_waits_for_outer_commit(self):
        with transaction.atomic():
            register("signup-A", "indexes", self.sdk)
            self.assertEqual(Signup.objects.get().tip, "")
            self.assertEqual(self.attempts, [])

        (attempt,) = self.attempts
        self.assertTrue(attempt.autocommit)
        self.assertEqual(attempt.method, "POST")
        self.assertEqual(attempt.url, "https://demo.invalid/v1/chat/completions")
        self.assertEqual(
            attempt.body,
            {
                "model": "lab-model",
                "messages": [
                    {"role": "user", "content": "Give one tip about indexes."}
                ],
            },
        )
        self.assertEqual(Signup.objects.get().tip, "Tip 1")

    def test_outer_rollback_discards_the_row_and_callback(self):
        with self.assertRaises(CancelSignup), transaction.atomic():
            register("signup-A", "indexes", self.sdk)
            raise CancelSignup

        self.assertFalse(Signup.objects.exists())
        self.assertEqual(self.attempts, [])

    def test_eager_request_outlives_the_rolled_back_row(self):
        with self.assertRaises(CancelSignup), transaction.atomic():
            row = Signup.objects.create(reference="signup-A", topic="indexes")
            write_tip(row.pk, row.topic, self.sdk)
            raise CancelSignup

        self.assertFalse(Signup.objects.exists())
        (attempt,) = self.attempts
        self.assertFalse(attempt.autocommit)

    def test_autocommit_with_no_atomic_block_runs_inline(self):
        row = Signup.objects.create(reference="signup-A", topic="indexes")
        schedule_tip(row, self.sdk)

        (attempt,) = self.attempts
        self.assertTrue(attempt.autocommit)
        self.assertEqual(Signup.objects.get().tip, "Tip 1")

    def test_two_registrations_send_twice_for_one_row(self):
        with transaction.atomic():
            pk = register("signup-A", "indexes", self.sdk)
            schedule_tip(Signup.objects.get(pk=pk), self.sdk)
            self.assertEqual(self.attempts, [])

        first, second = self.attempts
        self.assertEqual([first.status, second.status], [200, 200])
        self.assertEqual(first.body, second.body)
        self.assertEqual([first.autocommit, second.autocommit], [True, True])
        self.assertEqual(Signup.objects.get().tip, "Tip 2")

    def test_one_callback_can_make_two_http_attempts(self):
        self.next_status = 503
        register("signup-A", "indexes", self.sdk.with_options(max_retries=1))

        first, second = self.attempts
        self.assertEqual([first.status, second.status], [503, 200])
        self.assertEqual(first.body, second.body)
        self.assertEqual([first.autocommit, second.autocommit], [True, True])
        self.assertEqual(Signup.objects.get().tip, "Tip 2")

    def test_failure_after_commit_leaves_a_gap_on_replay(self):
        self.next_status = 503
        with self.assertRaises(openai.APIStatusError) as failure:
            register("signup-A", "indexes", self.sdk)

        self.assertEqual(failure.exception.status_code, 503)
        (attempt,) = self.attempts
        self.assertTrue(attempt.autocommit)
        row = Signup.objects.get()
        self.assertEqual(row.tip, "")
        self.assertEqual(register("signup-A", "indexes", self.sdk), row.pk)
        self.assertEqual(len(self.attempts), 1)
        self.assertEqual(Signup.objects.get().tip, "")
