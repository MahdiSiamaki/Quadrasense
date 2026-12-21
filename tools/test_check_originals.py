from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from check_originals import inventory


class LegacyFiles(unittest.TestCase):
    def test_hashes_only_matching_sizes_and_never_adopts_an_ambiguous_copy(self):
        rows = [(sha256(data).hexdigest(), str(len(data))) for data in (b"abc", b"xyz", b"12345")]
        with TemporaryDirectory() as name:
            folder = Path(name)
            for i, data in enumerate((b"abc", b"xyy", b"12345", b"12345")):
                (folder / f"{i}.csv").write_bytes(data)
            self.assertEqual(dict(records=3, bytes=11, invalid=0), inventory(rows, None))
            self.assertEqual(dict(records=3, bytes=11, invalid=0, unique=1, missing=1, ambiguous=1, unreadable=0),
                             inventory(rows, folder))
            self.assertEqual(4, len(list(folder.iterdir())))


if __name__ == "__main__":
    unittest.main()
