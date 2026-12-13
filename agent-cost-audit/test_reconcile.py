import json
import unittest
from itertools import product
from pathlib import Path
from unittest.mock import patch

from audit import audit
from reconcile import normalize, reconcile


class ReconcileTests(unittest.TestCase):
    def setUp(self):
        self.views = json.loads(Path(__file__).with_name("usage_views.json").read_text())
        self.msg = self.views["messages"]
        self.chat = self.views["kunavo_chat"]
        self.bucket = self.views["kunavo_bucket"]

    def test_counts_once(self):
        with patch("socket.create_connection", side_effect=AssertionError("no network")):
            result = reconcile(self.views)
        self.assertEqual(result, dict(uncached_input=1024, cache_write=4096, cache_read=8192, output=512))
        self.assertEqual(sum(result.values()) - result["output"], 13312)

    def test_counts_across_three_schemas(self):
        for u, r, w, o in product((0, 1, 8192), repeat=4):
            total = u + r + w
            views = {
                "messages": dict(input_tokens=u, cache_creation_input_tokens=w,
                                 cache_read_input_tokens=r, output_tokens=o),
                "kunavo_chat": dict(prompt_tokens=total, cache_creation_input_tokens=w,
                                    prompt_tokens_details={"cached_tokens": r}, completion_tokens=o),
                "kunavo_bucket": dict(requests=1, errors=0, input_tokens=total, cached_input_tokens=r,
                                      cache_write_tokens=w, output_tokens=o),
            }
            self.assertEqual(reconcile(views),
                             dict(uncached_input=u, cache_read=r, cache_write=w, output=o))

    def test_audit_counts_one_attempt(self):
        prices = json.loads(Path(__file__).with_name("example.json").read_text())["prices_usd_per_million"]
        summary = audit({"prices_usd_per_million": prices, "tasks": [
            dict(id="one", kind="work", accepted=True, attempts=[reconcile(self.views)])]})
        self.assertEqual(summary["work_attempts"], 1)
        self.assertEqual(summary["work_estimated_usd"], "0.0285696")

    def test_split_without_flat_field(self):
        self.msg.pop("cache_creation_input_tokens")
        self.msg["cache_creation"].update(ephemeral_5m_input_tokens=2048, ephemeral_1h_input_tokens=2048)
        self.assertEqual(reconcile(self.views)["cache_write"], 4096)

    def test_disagreeing_split(self):
        self.msg["cache_creation"]["ephemeral_1h_input_tokens"] = 1
        with self.assertRaisesRegex(ValueError, "TTL"):
            reconcile(self.views)

    def test_ambiguous_or_missing_usage(self):
        for value in (None, {}, self.chat, dict(self.msg, messages=[])):
            with self.assertRaises(ValueError):
                reconcile(value)
        with self.assertRaises(ValueError):
            normalize("unspecified", self.msg)

    def test_missing_cache_is_unknown(self):
        del self.chat["prompt_tokens_details"]
        with self.assertRaisesRegex(ValueError, "cached_tokens"):
            reconcile(self.views)

    def test_invalid_counts(self):
        for bad in (None, True, False, 2.5, -1, "0"):
            self.msg["input_tokens"] = bad
            with self.assertRaisesRegex(ValueError, "input_tokens"):
                reconcile(self.views)

    def test_overlapping_subsets(self):
        for view in ("kunavo_chat", "kunavo_bucket"):
            key = "cache_write_tokens" if view == "kunavo_bucket" else "cache_creation_input_tokens"
            with self.assertRaisesRegex(ValueError, "exceed"):
                normalize(view, dict(self.views[view], **{key: 6000}))

    def test_disagreeing_total(self):
        self.chat["total_tokens"] += 1
        with self.assertRaisesRegex(ValueError, "Chat total"):
            reconcile(self.views)

    def test_matching_total_different_mix(self):
        self.bucket["cached_input_tokens"] -= 1
        self.bucket["cache_write_tokens"] += 1
        with self.assertRaisesRegex(ValueError, "cache_write, cache_read"):
            reconcile(self.views)

    def test_rejects_mixed_buckets(self):
        for requests, errors in [(0, 0), (2, 0), (1, 1)]:
            self.bucket.update(requests=requests, errors=errors)
            with self.assertRaisesRegex(ValueError, "one success"):
                reconcile(self.views)
