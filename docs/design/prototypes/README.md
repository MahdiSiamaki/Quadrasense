# Prototypes

Two of them. **`src`** holds working pages of the design the owner approved on 2026-12-14, beside the pages as they were. They are built
from the product's own tokens, messages and components, and from new parts in `src/parts`. **`app`** is the product itself with the changes of
proposal 11 in it, [described at the end](#the-product-itself-as-a-prototype). It showed proposal 10 before. Every name and figure in both is made up. No
production file imports this folder, and the product's build does not read it.

What to build from `src` is in [`../roadmap.md`](../roadmap.md). The decisions are in [`../proposals.md`](../proposals.md).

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

## The product itself, as a prototype

`app` runs the real interface of this checkout on a stand-in for the server, so what the owner approves is the code that gets merged, not a
drawing of it. A page around it lists the items, each beside today's page:

| Folder | What it is |
|---|---|
| `app/api` | The stand-in: it answers the app's own requests from made-up data, and keeps what a person does until the page is loaded again |
| `app/review` | The list of the items, their texts, and the frame that shows *Today* and *Proposed* |
| `app/router.ts` | The app's routes behind a `#`, so the pages open from any folder |
| `app/vite.config.mjs` | The three builds |

*Today* is built from a second checkout, on `main`:

```bash
cd frontend && npm ci
export PROTOTYPES_OUT=<a folder>
LOOK=proposed npx vite build --config ../docs/design/prototypes/app/vite.config.mjs
LOOK=today APP=<another checkout>/frontend npx vite build --config ../docs/design/prototypes/app/vite.config.mjs
LOOK=review npx vite build --config ../docs/design/prototypes/app/vite.config.mjs
```

Serve the folder from any web server and open `index.html`. One picture alone has its own address:

```
proposed/index.html#~lang=fa&theme=dark&state=empty&item=NF-20~/imports
```

| Part | Values |
|---|---|
| `lang`, `theme` | `en`, `fa`; `light`, `dark` |
| `state` | `ready`, `loading`, `empty`, `error`, for the requests of the item named in `item` only |
| `look` | An identifier handed to the Explorer: `explorer:9121234001`, or `explorer:relationships:<IMEI>`. The numbers 9121234001 to 9121234008 have a story |
| `at` | The card to open at, by the key of its heading |
| `fill` | What to type, `selector=>text`, several with `\|\|` between them |
| `press` | The button to press, by the key of its words or `css:<selector>`, several one after the other with `\|\|` between them |
| after the last `~` | The page's own address |

**What is not real in it:** the server. The stand-in answers in the shape the real one will have. Counting, permissions, the gate and the
allowance are the backend's work and are proven there, not here. An item the owner refuses is taken out of the interface again before the
merge.
