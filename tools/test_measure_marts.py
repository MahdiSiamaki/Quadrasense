from datetime import date
import unittest
from unittest.mock import Mock

from measure_marts import current, impact


class MartChecks(unittest.TestCase):
    def test_keeps_direction_and_unit_and_checks_the_stored_counts(self):
        day = date(2026, 1, 1)
        query = Mock(side_effect=[[[day.isoformat()]], [[7, 7, 6, 2, 1]], [[3, 3, 1, 2, 0]]])
        self.assertEqual({("2026-01", "imsi"): [1, 7, 6, 2, 1], ("2026-01", "imei"): [1, 3, 1, 2, 0]},
                         impact(query, day, day))
        with self.assertRaises(ValueError):
            impact(Mock(side_effect=[[[day.isoformat()]], [[8, 7, 6, 2, 1]]]), day, day)

    def test_rejects_a_moving_baseline(self):
        parts = [[2, 8, 110, 7]]
        self.assertEqual((2, 8, 5, 3, 110), current(Mock(side_effect=[parts, [[5]], parts])))
        with self.assertRaises(ValueError):
            current(Mock(side_effect=[parts, [[5]], [[2, 8, 110, 8]]]))


if __name__ == "__main__":
    unittest.main()
