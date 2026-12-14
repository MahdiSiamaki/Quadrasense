# Prototypes

Working pages of every proposal in [`../proposals.md`](../proposals.md), beside today's. They are built from the product's own
tokens, messages and components, and from new parts in `src/parts` where a proposal needs one. Every name and figure in them is
made up. No production file imports this folder, and the product's build does not read it.

## Open them

They need the frontend's packages and nothing else:

```bash
cd frontend && npm ci
npx vite --config ../docs/design/prototypes/vite.config.mjs
```

Then open <http://127.0.0.1:5190>. The first page lists the proposals and collects the decisions. Each proposal shows today's page
and its versions, side by side if wanted, in English and Persian, light and dark, at 1280, 1440 and 1920 px, with the states loading,
empty and error where they apply.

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
| `view` and `page` | `header` (`events`, `device`, `risk`, `status`), `filters` (`more`), `dates`, `help` (`context`, `center`), `devices`, `dashboard`, `list`, `parts`, `trend` (`esim`, `sunset`, `first`, `older`) |
| `v` | `today`, or the letter of a version |
| `lang`, `theme` | `en`, `fa`; `light`, `dark` |
| `state` | `ready`, `loading`, `empty`, `error`, for `filters`, `dashboard` and `list` |
| `motion` | `full`, `reduced`. The system's own setting is followed too |

## What they are not

- **Not code to copy.** They have no tests, and their data never comes from a server. The specification says what to build, and
  the prototype shows how it looks and behaves.
- **Not a second design system.** A part in `src/parts` is a drawing of the shared part that proposal 9 asks for, and goes when that part exists.
- **Not frozen.** They use the product's tokens and components, so a change to those changes the picture. The commit written beside a
  decision is the picture that was approved.
