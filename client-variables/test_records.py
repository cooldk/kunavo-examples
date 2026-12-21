"""Check the published observations without running either CLI."""

import json
import unittest
from itertools import product
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL = "claude-sonnet-4-6"


class Records(unittest.TestCase):
    def test_oc(self):
        rows = [json.loads(line) for line in (HERE / "opencode.jsonl").read_text().splitlines()]
        self.assertEqual(len(rows), 14)
        for style in ("provider", "providers"):
            versioned = {
                (r["setting"], r["env"]): r["requests"]
                for r in rows
                if r["config"] == style and r["path"] == "/v1/chat/completions"
            }
            expected = {
                (form, env): [
                    "literal-name" if form == "name" else "value" if env == "set" else "no-header"
                ]
                for form, env in product(("name", "template"), ("set", "empty", "unset"))
            }
            self.assertEqual(versioned, expected)
            bare = [r for r in rows if r["config"] == style and r["path"] == "/chat/completions"]
            self.assertEqual(len(bare), 1)
            self.assertEqual(bare[0]["requests"], ["value"])
        self.assertTrue(all(r["success"] and r["model"] == MODEL for r in rows))

    def test_omp(self):
        saved = json.loads((HERE / "omp.json").read_text())
        rows = saved["api_cases"]
        self.assertEqual(len(rows), 7)
        result = {
            (r["api_key_form"], r["environment"]): r["credential"]
            for r in rows
            if r["post_path"] == "/v1/chat/completions"
        }
        expected = {
            (form, env): "expression_literal"
            if form == "expression"
            else "env_value"
            if env == "set"
            else "name_literal"
            for form, env in product(("name", "expression"), ("set", "empty", "unset"))
        }
        self.assertEqual(result, expected)
        bare = [r for r in rows if r["post_path"] == "/chat/completions"]
        self.assertEqual(len(bare), 1)
        self.assertEqual(bare[0]["credential"], "env_value")
        self.assertTrue(all(r["marked_posts"] == 1 and r["model"] == MODEL for r in rows))

    def test_discovery(self):
        fixed, auto, image, video = json.loads((HERE / "omp.json").read_text())["catalog_cases"]
        self.assertEqual(fixed["listed"], [MODEL])
        self.assertEqual(auto["listed"], [MODEL, image["model"], video["model"]])
        for item in (image, video):
            self.assertEqual(item["post_path"], "/v1/chat/completions")
            self.assertEqual(item["marked_posts"], 1)


if __name__ == "__main__":
    unittest.main()
