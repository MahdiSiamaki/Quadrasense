# Prototypes

Working pages of the design the owner approved on 2026-12-14, beside the pages as they were. They are built from the product's own
tokens, messages and components, and from new parts in `src/parts`. Every name and figure in them is made up. No production file
imports this folder, and the product's build does not read it.

What to build from them is in [`../roadmap.md`](../roadmap.md). The decisions are in [`../proposals.md`](../proposals.md).

## Open them

They need the frontend's packages and nothing else:

```bash
cd frontend && npm ci
npx vite --config ../docs/design/prototypes/vite.config.mjs
```

Then open <http://127.0.0.1:5190>. The first page lists what was approved, in which package it is built, and what was settled when the
proposals were put together. Each proposal shows the page as it was and as approved, side by side if wanted, in English and Persian,
light and dark, at 1280, 1440 and 1920 px, with the states loading, empty and error where they apply.

To build them into a folder that opens from any web server:

```bash
PROTOTYPES_OUT=<a folder> npx vite build --config ../docs/design/prototypes/vite.config.mjs
```

## One picture by its address

`stage.html` shows one page alone, without the frame around it. This is what a reviewer opens beside the product, and what a script
photographs:

```
http://127.0.0.1:5190/stage.html#view=list&v=a&lang=fa&theme=dark&state=loading
```

| Part | Values |
|---|---|
| `view` and `page` | `header` (`events`, `device`, `risk`, `status`, `own`, `edit`), `filters` (`more`), `dates`, `help` (`context`, `center`), `devices`, `dashboard`, `list`, `parts`, `trend` (`esim`, `sunset`, `first`, `older`) |
| `v` | `a` as approved, `today` as it was. `own` and `edit` have no picture of today |
| `lang`, `theme` | `en`, `fa`; `light`, `dark` |
| `state` | `ready`, `loading`, `empty`, `error`, for `filters`, `dashboard` and `list` |
| `motion` | `full`, `reduced`. The system's own setting is followed too |

## What changed after the decision

The owner chose from the pictures at commit `0630f5a`, which also holds the versions that were not chosen. Each proposal had been drawn by
itself. Where two of them disagreed, the pictures here follow the answer in `roadmap.md`, "Settled conflicts". **These are the pictures
to build.**

## What they are not

- **Not code to copy.** They have no tests, and their data never comes from a server. The roadmap says what to build, and the prototype
  shows how it looks and behaves.
- **Not complete.** Six of the twelve Help topics have an example article, and one risk list, one dashboard and one planning tab stand
  for the others.
- **Not a second design system.** A part in `src/parts` is a drawing of a shared part, and goes when the product has that part.
- **Not frozen.** They use the product's tokens and components, so a change to those changes the picture.
