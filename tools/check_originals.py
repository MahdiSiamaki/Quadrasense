"""Read-only inventory of legacy originals. Only aggregate counts go to stdout."""
import argparse
from collections import Counter
import hashlib
from pathlib import Path
import re

from reconcile_days import read


def inventory(rows, folder):
    wanted = Counter()
    sizes = set()
    invalid = 0
    for digest, length in rows:
        if not re.fullmatch("[0-9a-f]{64}", digest):
            invalid += 1
            continue
        wanted[digest, int(length)] += 1
        sizes.add(int(length))
    matches = Counter()
    errors = 0
    if folder is not None:
        # Scan the operator-selected folder only. Database names and stored paths never
        # become paths to open. Skip links, junctions and files changing during hashing.
        if not folder.is_dir() or folder.is_symlink() or getattr(folder, "is_junction", lambda: False)():
            raise ValueError("Choose a local directory containing the unpacked originals")
        for path in folder.iterdir():
            try:
                if path.is_symlink() or not path.is_file():
                    continue
                before = path.stat()
                if before.st_size not in sizes:
                    continue
                with path.open("rb") as stream:
                    digest = hashlib.file_digest(stream, "sha256").hexdigest()
                after = path.stat()
                if before.st_size != after.st_size or before.st_mtime_ns != after.st_mtime_ns:
                    errors += 1
                else:
                    matches[digest, before.st_size] += 1
            except OSError:
                errors += 1
    counts = dict(records=len(rows), bytes=sum(int(size) for _, size in rows), invalid=invalid)
    if folder is not None:
        counts.update(unique=0, ambiguous=0, missing=0, unreadable=errors)
        for key, n in wanted.items():
            state = "missing" if not matches[key] else "unique" if n == matches[key] == 1 else "ambiguous"
            counts[state] += n
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres", default="sqm-postgres")
    parser.add_argument("--folder", type=Path, help="directory with unpacked files (top level only, Python 3.11+)")
    args = parser.parse_args()
    rows = read(["docker", "exec", "-e", "PGOPTIONS=-cdefault_transaction_read_only=on", args.postgres,
                 "psql", "-XAt", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-U", "sqm", "-d", "sqm", "-c",
                 r"""SELECT lower(trim(sha256)), file_bytes FROM imports.import_file
                     WHERE is_blob_present AND replace(stored_path, chr(92), '/') ~ '^([A-Za-z]:/|/)'"""])
    counts = inventory(rows, args.folder)
    print("inventory" if args.folder is None else "comparison", *(f"{k}={v}" for k, v in counts.items()))
    return int(any(counts.get(key, 0) for key in ("invalid", "ambiguous", "missing", "unreadable")))


if __name__ == "__main__":
    raise SystemExit(main())
