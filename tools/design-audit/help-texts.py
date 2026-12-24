"""Rebuild the R25 register from the current English catalogue.

Run python tools/design-audit/help-texts.py at the root. Keep decisions next to
their keys in the register. A marked text remains traceable after it gets shorter
or moves out of the catalogue.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOGUE = ROOT / "frontend/src/i18n/locales/en.json"
REGISTER = ROOT / "docs/design/help-texts.md"

PAGES = {
    "analysis": "Monitoring / Analytics",
    "archive.details": "Monitoring / Analytics",
    "archive.unavailable": "Monitoring / Health",
    "archive": "Monitoring / Operational logs",
    "screens.audit": "Monitoring / Audit log",
    "stored.chain": "Monitoring / Audit log",
    "stored.import": "Imports",
    "stored.notice": "Notifications",
    "stored.image": "Devices",
    "qualityCategories": "Data quality",
    "capabilities": "Devices",
    "charts": "Shared charts",
    "shell": "Shared navigation",
    "dashboard": "Dashboards",
    "appearance": "Preferences",
    "auth": "Sign-in and recovery",
    "risk": "Risk",
    "service.explorer": "Explorer",
    "service.reference": "Integration / API reference",
    "service.scope": "Integration / Clients",
    "service.role": "Settings / Roles",
    "service.risk": "Risk",
    "service.planning": "Network planning",
    "service": "Shared API messages",
    "phrases.risk": "Risk",
    "phrases.devices": "Devices",
    "phrases.imsi": "Lookup",
    "phrases.iccid": "Lookup",
    "phrases": "Shared",
    "notifications": "Notifications",
    "importGate": "Imports",
    "notes": "Shared charts",
    "fileMeasures": "Data quality",
    "riskLists": "Risk",
    "fewSims": "Devices",
    "currentUse": "Explorer",
    "imeiPairs": "Explorer",
    "lifecyclePairs": "Network planning",
    "slots": "Network planning",
    "brands": "Network planning",
    "planningCards": "Dashboards",
    "identifierExports": "Identifier exports",
}


def page(key):
    for prefix, destination in PAGES.items():
        if key.startswith(prefix):
            return destination
    return key.removeprefix("screens.").split(".")[0].capitalize()


def messages(node, prefix=""):
    if isinstance(node, str):
        if len(node.split()) >= 12:
            yield prefix, node
        return
    for key, value in node.items():
        yield from messages(value, f"{prefix}.{key}" if prefix else key)


def generate():
    prior = REGISTER.read_text(encoding="utf-8") if REGISTER.exists() else ""
    rows = {}
    for line in prior.splitlines():
        match = re.match(r"^\| `([^`]+)` \| (.*) \| ([^|]*) \| ([^|]*) \|$", line)
        if match and match[4].strip():
            rows[match[1]] = match.groups()[1:]

    for key, words in messages(json.loads(CATALOGUE.read_text(encoding="utf-8"))):
        mark = rows.get(key, ("", "", ""))[2]
        text = words.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        rows[key] = (text.replace("|", r"\|").replace("\n", "<br>"), page(key), mark)

    lines = [
        "# Explanations on the pages",
        "",
        "Run `python tools/design-audit/help-texts.py` to refresh the English messages of 12 or more words.",
        "The last column records each decision under [R25](roadmap.md). Leave it blank until reviewed.",
        "Mark a text `stays`, `shortened`, `moved to` with its article, or `removed` with the text that covers it.",
        "",
        "| Key | Words | Page | Decision |",
        "|---|---|---|---|",
    ]
    for key, (text, destination, decision) in sorted(rows.items()):
        lines.append(f"| `{key}` | {text} | {destination} | {decision} |")
    REGISTER.write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    generate()
