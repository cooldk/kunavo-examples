import tempfile
from pathlib import Path
import unittest

from check import catalog, ROWS, verify


class LocalCatalogTests(unittest.TestCase):
    def test_distinguish_missing_metadata(self):
        rows = {item["id"]: item for item in catalog(ROWS)["data"]}
        self.assertNotIn("kunavo", rows["fixture-unknown"])
        self.assertEqual(rows["fixture-paint"]["kunavo"]["endpoint"], "image")
        self.assertEqual(len(rows), 6)

    def test_id_is_not_a_capability(self):
        result = catalog([("looks-like-an-image", "chat"), ("chat", "video")])
        self.assertEqual(result["data"][0]["kunavo"]["endpoint"], "chat")
        self.assertEqual(result["data"][1]["kunavo"]["endpoint"], "video")

    def test_wrong_binary_stops_before_execution(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            src = root / "sample"
            src.write_bytes(b"fixture")
            with self.assertRaises(SystemExit):
                verify(root, src, None)
            self.assertFalse((root / "home").exists())
