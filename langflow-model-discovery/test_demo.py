"""Assertions over the actual released callback / localhost HTTP run."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parent


class DiscoveryDemoTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        result = subprocess.run([sys.executable, str(ROOT / "run_demo.py")], text=True, capture_output=True, timeout=100)
        if result.returncode:
            raise RuntimeError(result.stderr or result.stdout)
        cls.raw = result.stdout
        cls.report = json.loads(cls.raw)
        cls.cases = {row["case"]: row for row in cls.report["observations"]}

    def test_real_registry_callbacks(self):
        r = self.report["registry"]
        self.assertTrue(r["original_discovery_callback"])
        self.assertTrue(r["original_validator_callback"])
        self.assertTrue(r["in_provider_catalog"])
        self.assertTrue(r["live_only"])
        self.assertEqual(r["components"], [])

    def test_pinned_versions(self):
        self.assertEqual(self.report["versions"]["lfx"], "1.13.5")
        self.assertEqual(self.report["versions"]["lfx-openai-compatible"], "0.2.0")

    def test_root_and_v1_paths(self):
        for name in ("root_url", "v1_url", "v1_trailing_slash"):
            self.assertTrue(self.cases[name]["validator_ok"])
            self.assertEqual([m["name"] for m in self.cases[name]["llm"]], ["fixture-chat", "fixture-embedding"])
        self.assertEqual({r["path"] for r in self.report["requests"]}, {"/v1/models"})

    def test_model_type_is_annotation_not_capability_filter(self):
        row = self.cases["root_url"]
        self.assertEqual([m["name"] for m in row["llm"]], [m["name"] for m in row["embeddings"]])
        self.assertTrue(all(m["model_type"] == "llm" and m["tool_calling"] for m in row["llm"]))
        self.assertTrue(all(m["model_type"] == "embeddings" and not m["tool_calling"] for m in row["embeddings"]))

    def test_plain_list_and_optional_key(self):
        self.assertEqual([m["name"] for m in self.cases["plain_list_no_key"]["llm"]], ["fixture-a", "fixture-b"])
        rows = [r for r in self.report["requests"] if r["case"] == "plain_list_no_key"]
        self.assertEqual(len(rows), 3)
        self.assertTrue(all(not r["authorization_present"] for r in rows))

    def test_dummy_key_forwarding_without_logging(self):
        rows = [r for r in self.report["requests"] if r["case"] != "plain_list_no_key"]
        self.assertTrue(all(r["authorization_matches_fixture"] for r in rows))
        self.assertNotIn("local-fixture-only-not-a-real-key", self.raw)

    def test_bad_json_can_validate_but_discover_nothing(self):
        row = self.cases["malformed_json"]
        self.assertTrue(row["validator_ok"])
        self.assertEqual(row["llm"], [])
        self.assertEqual(row["embeddings"], [])

    def test_unrecognized_shape_can_validate_but_discover_nothing(self):
        row = self.cases["unrecognized_shape"]
        self.assertTrue(row["validator_ok"])
        self.assertEqual(row["llm"], [])
        self.assertEqual(row["embeddings"], [])

    def test_auth_and_server_errors(self):
        for name in ("unauthorized", "forbidden", "server_error"):
            self.assertFalse(self.cases[name]["validator_ok"])
            self.assertEqual(self.cases[name]["validator_error_type"], "ValueError")
            self.assertEqual(self.cases[name]["llm"], [])
            self.assertEqual(self.cases[name]["embeddings"], [])

    def test_redirect_not_followed(self):
        self.assertFalse(self.cases["redirect"]["validator_ok"])
        self.assertEqual(self.cases["redirect"]["llm"], [])
        self.assertFalse(any(r["path"] == "/redirect-trap" for r in self.report["requests"]))

    def test_only_fixture_network_and_no_inference(self):
        self.assertEqual(self.report["network"]["blocked_connects"], 0)
        self.assertEqual(self.report["network"]["blocked_dns"], 0)
        self.assertEqual(self.report["network"]["local_connects"], 30)
        self.assertEqual(len(self.report["requests"]), 30)
        self.assertTrue(all(r["method"] == "GET" and r["path"] == "/v1/models" for r in self.report["requests"]))

    def test_all_case_expectations(self):
        self.assertTrue(self.report["all_case_expectations_met"])
        self.assertEqual(len(self.cases), 10)


if __name__ == "__main__":
    unittest.main()
