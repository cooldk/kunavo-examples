import unittest
from ceiling import ceiling, effective_window


class CompactionTests(unittest.TestCase):
    def test_input_limit(self):
        self.assertEqual(effective_window(1_050_000, 922_000), 922_000)
        self.assertEqual(effective_window(200_000, 300_000), 200_000)
        self.assertEqual(effective_window(200_000), 200_000)
        self.assertEqual(effective_window(200_000, 0), 200_000)
        with self.assertRaises(ValueError):
            effective_window(0)

    def test_percentage_and_rounding(self):
        self.assertEqual(ceiling(922_000, "75%"), 230_500)
        self.assertEqual(ceiling(1_000_000, "75%"), 250_000)
        self.assertEqual(ceiling(100_005, "10%"), 90_004)

    def test_fixed_reserve_changes_meaning(self):
        self.assertEqual(ceiling(922_000, 650_000), 272_000)
        self.assertEqual(ceiling(1_000_000, 650_000), 350_000)
        self.assertEqual(ceiling(200_000, 650_000), 170_000)
        self.assertEqual(ceiling(200_000, 200_000), 170_000)
        self.assertEqual(ceiling(200_000, 0), 200_000)

    def test_default_and_small_window(self):
        self.assertEqual(ceiling(922_000), 783_700)
        self.assertEqual(ceiling(32_000), 16_000)
        self.assertEqual(ceiling(31_999), 27_200)

    def test_bad_buffers(self):
        for x in ("100%", "0%", "-1%", "75", 0.75, -3, True):
            with self.subTest(buffer=x), self.assertRaises(ValueError):
                ceiling(922_000, x)
