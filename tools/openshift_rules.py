"""Writes deploy/monitoring/*.yml as PrometheusRule objects for OpenShift.

Kustomize cannot put one file inside another, so the rules exist twice: in Prometheus's own format, which any
Prometheus reads, and as the objects a cluster's operator reads. This makes the second from the first, and
OpenShiftManifestTests fails while they differ.

    python tools/openshift_rules.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RULES = ROOT / "deploy" / "monitoring"
OUT = ROOT / "deploy" / "openshift" / "components" / "monitoring" / "rules.yaml"

HEAD = """\
# Written by tools/openshift_rules.py from deploy/monitoring/*.yml. Change a rule there and run it again.
"""


def main() -> None:
    parts = []
    for path in sorted(RULES.glob("*.yml")):
        text = path.read_text(encoding="utf-8")
        groups = text[text.index("groups:"):].rstrip("\n")
        name = path.stem.removesuffix("-rules").replace("prometheus", "quadrasense")
        parts.append(
            "apiVersion: monitoring.coreos.com/v1\n"
            "kind: PrometheusRule\n"
            f"metadata:\n  name: {name}\n"
            "spec:\n" + "\n".join(("  " + line).rstrip() for line in groups.split("\n")) + "\n"
        )
    OUT.write_text(HEAD + "---\n".join(parts), encoding="utf-8", newline="\n")
    print(f"{OUT.relative_to(ROOT).as_posix()}: {len(parts)} objects")


if __name__ == "__main__":
    main()
