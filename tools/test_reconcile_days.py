import unittest

from reconcile_days import compare, explain, reconstruct, walk


class Reconciliation(unittest.TestCase):
    def test_opening_state_does_not_depend_on_the_kpi_or_the_file_net(self):
        transitions = [("1970-01-01", "0", "7", "99"), ("b", "-2"), ("a", "1")]
        self.assertEqual({"a": 8, "b": 6, "c": 6}, reconstruct(["c", "a", "b"], transitions))
        with self.assertRaises(ValueError):
            reconstruct(["a"], transitions)

    def test_partial_unexpected_and_missing_dates_fail_even_when_totals_match(self):
        days = {"a": 2, "b": 3}
        self.assertFalse(compare(days, days, days, days))
        self.assertEqual({"a", "b", "c"}, set(compare(days, {"a": 1, "b": 4}, days, {"b": 3, "c": 2})))

    def test_peak_separates_eligibility_from_redundant_labels(self):
        series = [("a", "20", "0", "1", "1", "0"), ("b", "17", "17", "2", "3", "6")]
        gaps, detail = explain(series, [("b", "1", "3", "5", "2", "1", "0")])
        self.assertEqual({"a": 4, "b": 0}, gaps)
        self.assertEqual(dict(peak="a", chart=20, projection=16, anchor="b", days=1, file_net=-3,
                              eligible_net=-2, state_net=1, redundant_adds=1, redundant_removes=4,
                              same_day_pairs=0), detail)

    def test_peak_after_a_late_anchor_and_a_day_without_eligible_events(self):
        series = [("a", "10", "10", "2", "3", "1"), ("b", "12", "0", "1", "2", "0")]
        gaps, detail = explain(series, [])
        self.assertEqual(2, gaps["b"])
        self.assertEqual("b", detail["peak"])
        self.assertEqual(10, detail["projection"])
        with self.assertRaises(ValueError):
            explain(series, [("c", "0", "0", "0", "0", "0", "0")])

    def test_repeated_add_and_late_import_do_not_move_the_anchor(self):
        # The second day arrived after the third and its add was redundant.
        series = [("a", "9", "8", "1"), ("b", "10", "0", "3"), ("c", "10", "10", "2")]
        self.assertEqual({"a": -1, "b": 0, "c": 0}, walk(series, {"a": 2, "b": 0, "c": 0}))


if __name__ == "__main__":
    unittest.main()
