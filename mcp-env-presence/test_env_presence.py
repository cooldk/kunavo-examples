import json
from pathlib import Path
import subprocess
import sys
import unittest


SCRIPT = Path(__file__).with_name("env_presence.py")


class ProcessEnvironmentTests(unittest.TestCase):
    def run_cli(self, names, environment):
        return subprocess.run(
            [sys.executable, "-S", str(SCRIPT), *names],
            env=environment,
            capture_output=True,
            text=True,
            check=False,
        )

    def states(self, result):
        self.assertEqual(result.stderr, "")
        payload = json.loads(result.stdout)
        self.assertEqual(payload["scope"], "current-process")
        return payload["variables"]

    def test_unset_is_not_empty(self):
        result = self.run_cli(["DOCS_TOKEN"], {})
        self.assertEqual(result.returncode, 1)
        self.assertEqual(self.states(result), [{"name": "DOCS_TOKEN", "state": "unset"}])

    def test_empty_string(self):
        result = self.run_cli(["DOCS_TOKEN"], {"DOCS_TOKEN": ""})
        self.assertEqual(result.returncode, 1)
        self.assertEqual(self.states(result), [{"name": "DOCS_TOKEN", "state": "empty"}])

    def test_nonempty_value_never_appears(self):
        sentinel = "SYNTHETIC-ONLY-do-not-print-90210"
        result = self.run_cli(["DOCS_TOKEN"], {"DOCS_TOKEN": sentinel})
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.states(result), [{"name": "DOCS_TOKEN", "state": "present"}])
        self.assertNotIn(sentinel, result.stdout + result.stderr)

    def test_whitespace_is_nonempty(self):
        for value in (" ", "\t", "\n"):
            with self.subTest(value=repr(value)):
                result = self.run_cli(["DOCS_TOKEN"], {"DOCS_TOKEN": value})
                self.assertEqual(result.returncode, 0)
                self.assertEqual(self.states(result), [{"name": "DOCS_TOKEN", "state": "present"}])

    def test_mixed_states_and_unrequested_names(self):
        result = self.run_cli(
            ["FIRST", "SECOND", "THIRD"],
            {"SECOND": "", "THIRD": "synthetic", "UNREQUESTED_PRIVATE": "do-not-print"},
        )
        self.assertEqual(result.returncode, 1)
        self.assertEqual(self.states(result), [
            {"name": "FIRST", "state": "unset"},
            {"name": "SECOND", "state": "empty"},
            {"name": "THIRD", "state": "present"},
        ])
        self.assertNotIn("UNREQUESTED_PRIVATE", result.stdout + result.stderr)
        self.assertNotIn("do-not-print", result.stdout + result.stderr)

    def test_duplicate_names_preserve_first_order(self):
        result = self.run_cli(["B", "A", "B"], {"A": "x", "B": "y"})
        self.assertEqual(result.returncode, 0)
        self.assertEqual(self.states(result), [
            {"name": "B", "state": "present"}, {"name": "A", "state": "present"},
        ])

    def test_argument_errors_do_not_echo_input(self):
        invalid_inputs = [[], ["TOKEN=SYNTHETIC-SECRET"], ["--SYNTHETIC-SECRET"], ["9NAME"], ["变量"]]
        for names in invalid_inputs:
            with self.subTest(names=names):
                result = self.run_cli(names, {})
                self.assertEqual(result.returncode, 2)
                self.assertEqual(result.stdout, "")
                self.assertEqual(result.stderr, "Expected one or more environment-variable names, not values or assignments.\n")

    def test_each_child_has_its_own_environment(self):
        cases = [({}, "unset", 1), ({"PROBE": ""}, "empty", 1), ({"PROBE": "synthetic"}, "present", 0)]
        for environment, state, code in cases:
            result = self.run_cli(["PROBE"], environment)
            self.assertEqual(result.returncode, code)
            self.assertEqual(self.states(result), [{"name": "PROBE", "state": state}])


if __name__ == "__main__":
    unittest.main()
