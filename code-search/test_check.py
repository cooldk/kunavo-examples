"""Run with python3 -B -m unittest -v in this directory. No network or keys."""
import io
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import check

HERE = Path(__file__).resolve().parent
REPORT = (HERE / "gortex-example.txt").read_text()


class PresetTest(unittest.TestCase):
    def test_staged_cli_fixture(self):
        self.assertEqual(check.gortex(io.StringIO(REPORT)), "present")

    def test_custom_is_not_bundled(self):
        source = REPORT.replace("gateway preset (built in", "custom provider (providers.json)")
        self.assertEqual(check.gortex(io.StringIO(source)), "custom")

    def test_do_not_echo_custom_headers(self):
        result = subprocess.run(
            [sys.executable, "-IB", str(HERE / "check.py"), "gortex"],
            input="name: kunavo\nsource: custom provider\nheader: mock=PRIVATE_FIXTURE\n",
            text=True, capture_output=True, check=False,
        )
        self.assertEqual(result.returncode, 1)
        self.assertNotIn("PRIVATE_FIXTURE", result.stdout + result.stderr)

    def test_reject_wrong_or_incomplete_report(self):
        for text in ("", "name: kunavo", REPORT + REPORT,
                     REPORT.replace("schema_mode:      prompt", "schema_mode: json_schema"),
                     REPORT.replace(check.ENDPOINT, "https://example.org/v1"),
                     REPORT.replace("claude-haiku-4-5", "sonnet")):
            with self.subTest(text=text):
                self.assertEqual(check.gortex(io.StringIO(text)), "unknown")

    def simulate(self, literal=True, choices=True, provider=True, url=check.ENDPOINT):
        with tempfile.TemporaryDirectory() as base:
            root = Path(base)
            conf = root / "chunkhound/core/config"
            conf.mkdir(parents=True)
            (conf / "llm_config.py").write_text(
                'raise RuntimeError("source must never be executed")\n'
                + 'LLMProviderLiteral = Literal["deepseek","openai"'
                + (',"kunavo"' if literal else '') + ']\n'
                + 'CLI_PROVIDER_CHOICES = ("deepseek","openai"'
                + (',"kunavo"' if choices else '') + ')\n')
            entry = '"kunavo": Spec(name="kunavo",default_base_url=' + repr(url) + ')'
            (conf / "provider_registry.py").write_text(
                'OPENAI_COMPATIBLE_PROVIDERS: dict = {"deepseek": Spec(),'
                + (entry if provider else '') + '}')
            return check.chunkhound(root)

    def test_all_three_without_import(self):
        self.assertEqual(self.simulate(), "present")

    def test_no_named_provider(self):
        self.assertEqual(self.simulate(False, False, False), "missing")

    def test_partial_backport(self):
        for flag in ("literal", "choices", "provider"):
            with self.subTest(flag=flag):
                self.assertEqual(self.simulate(**{flag: False}), "unknown")

    def test_wrong_default_endpoint(self):
        self.assertEqual(self.simulate(url="https://example.org/v1"), "unknown")

    def test_missing_source_has_a_distinct_exit_code(self):
        with tempfile.TemporaryDirectory() as base:
            proc = subprocess.run(
                [sys.executable, "-IB", str(HERE / "check.py"), "chunkhound",
                 "--root", base], capture_output=True, text=True, check=False)
            self.assertEqual(proc.returncode, 2)
            self.assertIn("unknown", proc.stdout)
