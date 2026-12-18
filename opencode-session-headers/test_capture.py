import json
import unittest
from pathlib import Path

from capture import ROUTE, config, summarize


class SessionHeaders(unittest.TestCase):
    def test_config_preserves_alias(self):
        self.assertEqual(config(8000, False)["provider"]["vllm-sr"]["models"]["auto"]["id"], ROUTE)
        self.assertEqual(config(8000, True)["providers"]["vllm-sr"]["models"]["auto"]["modelID"], ROUTE)

    def test_raw_ids_are_replaced_consistently(self):
        observed = [("parent", ["one", None, "one", None]), ("explore", ["one", "one", "two", "one"])]
        self.assertEqual(summarize(observed), {"parent": ["A", "-", "A", "-"], "explore": ["A", "A", "B", "A"]})

    def test_missing_or_ambiguous_delegation(self):
        for roles in [[], ["parent"], ["explore", "parent"], ["parent", "explore", "explore"]]:
            with self.subTest(roles=roles), self.assertRaises(ValueError):
                summarize([(role, [None] * 4) for role in roles])

    def test_distinct_child_on_all_builds(self):
        rows = [json.loads(line) for line in Path(__file__).with_name("observed.jsonl").read_text().splitlines()]
        self.assertEqual([(r["version"], r["config"]) for r in rows],
                         [("1.18.10", "v1"), ("1.19.6", "v1"), ("2.6.3", "v1"), ("2.6.3", "v2")])
        for row in rows:
            primary, parent, session, origin = row["explore"]
            self.assertEqual(row["parent"][0], "A")
            pair = (primary, parent) if session == "-" else (session, origin)
            self.assertEqual(pair, ("B", "A"))
            self.assertEqual(primary, "A" if row["version"] == "2.6.3" else "B")
