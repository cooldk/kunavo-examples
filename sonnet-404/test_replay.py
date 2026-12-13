"""No real gateway, networking, shell configuration or credentials needed."""

import os
import unittest
from unittest.mock import patch

from replay import CASES, MODEL, Case, first_check, replay


class TestPaths(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.enterContext(patch("socket.socket.connect", side_effect=AssertionError("network")))
        self.enterContext(patch("socket.getaddrinfo", side_effect=AssertionError("DNS")))

    def test_anthropic_appends_version(self):
        row = replay(CASES[0])
        self.assertEqual((row.get_path, row.post_path), ("/v1/v1/models", "/v1/v1/messages"))
        self.assertEqual((row.get_status, row.post_status), (404, 404))
        self.assertIsNone(row.in_first_page)
        self.assertEqual(row.first_check, "duplicate /v1")

    def test_openai_needs_version_in_base(self):
        row = replay(CASES[1])
        self.assertEqual((row.get_path, row.post_path), ("/models", "/chat/completions"))
        self.assertEqual((row.get_status, row.post_status), (404, 404))
        self.assertIsNone(row.in_first_page)
        self.assertEqual(row.first_check, "missing /v1")

    def test_alias_sent_literally(self):
        row = replay(CASES[2])
        self.assertEqual((row.get_path, row.get_status), ("/v1/models", 200))
        self.assertEqual((row.post_path, row.post_status), ("/v1/messages", 404))
        self.assertEqual(row.sent_model, "sonnet")
        self.assertFalse(row.in_first_page)
        self.assertIn("exact ID", row.first_check)

    def test_presence_does_not_imply_access(self):
        row = replay(CASES[3])
        self.assertEqual((row.get_status, row.post_status), (200, 404))
        self.assertTrue(row.in_first_page)
        self.assertIn("endpoint support", row.first_check)

    def test_working_controls_and_trailing_slash(self):
        for name, prefix, path in [
            ("anthropic", "", "/v1/messages"), ("openai", "/v1", "/v1/chat/completions")
        ]:
            for slash in ["", "/"]:
                with self.subTest(sdk=name, trailing=slash):
                    row = replay(Case("control", name, prefix + slash))
                    self.assertEqual((row.get_path, row.post_path), ("/v1/models", path))
                    self.assertEqual((row.get_status, row.post_status), (200, 200))
                    self.assertEqual(row.sent_model, MODEL)
                    self.assertTrue(row.in_first_page)
                    self.assertEqual(row.first_check, "success")

    def test_unknown_catalog_and_other_status(self):
        self.assertEqual(first_check("/v1/messages", 404, None), "inspect catalog response")
        for code in (401, 403, 429, 503):
            self.assertEqual(first_check("/v1/v1/messages", code, False), "inspect HTTP error")

    def test_checked_in_observations_match_both_sdks(self):
        import json
        from dataclasses import asdict
        from pathlib import Path

        expected = json.loads(Path(__file__).with_name("cases.json").read_text(encoding="utf-8"))
        self.assertEqual([asdict(replay(case)) for case in CASES], expected)
