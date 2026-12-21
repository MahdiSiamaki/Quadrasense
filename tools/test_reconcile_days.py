import unittest

from reconcile_days import compare, walk


class Reconciliation(unittest.TestCase):
    def test_partial_unexpected_and_missing_dates_fail_even_when_totals_match(self):
        days = {"a": 2, "b": 3}
        self.assertFalse(compare(days, days, days, days))
        self.assertEqual({"a", "b", "c"}, set(compare(days, {"a": 1, "b": 4}, days, {"b": 3, "c": 2})))

    def test_repeated_add_and_late_import_do_not_move_the_anchor(self):
        # The second day arrived after the third and its add was redundant.
        series = [("a", "9", "8", "1"), ("b", "10", "0", "3"), ("c", "10", "10", "2")]
        self.assertEqual({"a": -1, "b": 0, "c": 0}, walk(series, {"a": 2, "b": 0, "c": 0}))


if __name__ == "__main__":
    unittest.main()
