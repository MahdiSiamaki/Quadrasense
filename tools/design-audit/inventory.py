"""Counts, in the source, how often the same thing is written by hand instead of with a shared part.

    python tools/design-audit/inventory.py frontend/src

The figures of 2026-12-13 are in docs/design/inventory.md. A later run shows whether copies are going away. It only reads, and it
reads Vue templates with a pattern and not a parser: good enough to compare two runs, not to prove a single line.
"""

import os
import re
import sys
from collections import Counter

if len(sys.argv) != 2 or not os.path.isdir(sys.argv[1]):
    sys.exit(__doc__)
ROOT = sys.argv[1]
TAG = re.compile(r"""(?s)<([A-Za-z][\w.-]*)((?:\s+(?:"[^"]*"|'[^']*'|[^<>"'])*)?)\s*/?>""")


def template(path: str) -> str:
    """A component's template, without its comments and styles."""
    with open(path, encoding="utf-8") as file:
        text = file.read()
    text = text[max(text.find("<template>"), 0):]
    return re.sub(r"(?s)<style.*?</style>", "", re.sub(r"(?s)<!--.*?-->", "", text))


FILES = {
    os.path.relpath(os.path.join(folder, name), ROOT).replace("\\", "/"): template(os.path.join(folder, name))
    for folder, _, names in os.walk(ROOT)
    for name in names
    if name.endswith(".vue")
}


def classes(attributes: str) -> list[str]:
    found = re.search(r'(?<![:\w-])class="([^"]*)"', attributes)
    return found.group(1).split() if found else []


def tags(name: str, shared: bool = False):
    """Each <name> in the pages; with `shared`, in the design system too."""
    for file, text in FILES.items():
        if shared or not file.startswith("design-system/"):
            for match in TAG.finditer(text):
                if match.group(1) == name:
                    yield file, match.group(2)


def report(title: str, recipes: Counter, files: set[str], show: int = 10) -> None:
    print(f"\n{title}: {sum(recipes.values())} in {len(files)} files, written in {len(recipes)} ways")
    for recipe, number in recipes.most_common(show):
        print(f"  {number:4}  {recipe or '(no classes of its own)'}")


def by_recipe(title: str, name: str, pattern: str, shared: bool = False) -> None:
    """Counts the different sets of classes matching `pattern` that one element is given.

    An element without any, whose classes come from the page's script (`:class="field"`), counts under that expression.
    """
    recipes, files = Counter(), set()
    for file, attributes in tags(name, shared):
        recipe = " ".join(sorted(c for c in classes(attributes) if re.match(pattern, c)))
        bound = re.search(r':class="([^"]{0,40})', attributes)
        recipes[recipe or (f":class={bound.group(1)}" if bound else "")] += 1
        files.add(file)
    report(title, recipes, files)


def by_file(title: str, pattern: str) -> None:
    files = Counter({file: len(re.findall(pattern, text)) for file, text in FILES.items()})
    files = +files
    print(f"\n{title}: {sum(files.values())} in {len(files)} files")
    print("  " + "; ".join(f"{file} ({number})" for file, number in files.most_common(8)))


SIZE = r"^(?:p[xytbse]?-[\d.\[\]a-z%-]+|text-(?:2xs|xs|sm|base|lg|xl|2xl)|h-[\d.]+|min-h-[\d.\[\]a-z]+|rounded(?:-[\w]+)?)$"
TYPE = r"^(?:text-(?!\[var)|font-|tracking|uppercase|mt-|pb-)"

for kind in ("select", "input", "textarea", "button"):
    by_recipe(f"<{kind}> written in a page", kind, SIZE)
for kind in ("h1", "h2", "h3", "h4"):
    by_recipe(f"<{kind}>", kind, TYPE, shared=True)
for kind in ("th", "td"):
    by_recipe(f"<{kind}>, by padding", kind, r"^p[xytbse]?-", shared=True)
by_recipe("<label>", "label", r"^(?:text-(?:2xs|xs|sm)|font-|mb-|mt-|gap-|flex|block|sr-only|grid)", shared=True)

by_file("Links inside a sentence", r"(?s)<p\b(?:(?!</p>).)*?<RouterLink")
by_file("Segmented control standing in for tabs", r"(?s)<SegmentedControl(?=[^>]*\s(?::)?tabs\b)")
by_file("Status labels written by hand", r"rounded-full border")
by_file("Warnings written by hand", r'border-\[var\(--c-(?:warning|danger)\)\][^"]*bg-\[var\(--c-(?:warning|danger)-subtle\)\]')
by_file("Notes that only a mouse can open (title=)", r'\s:?title="(?!\{)')
by_file("Text of 11 px (text-2xs)", r"\btext-2xs\b")
by_file("Boxes that can scroll", r"overflow-(?:x-|y-)?auto|overflow-scroll")
by_file("Dialogs", r"<Modal\b")
