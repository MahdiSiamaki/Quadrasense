# ADR-033: Persian and English: vue-i18n, the language as an appearance setting, Vazirmatn first

- **Status:** Accepted
- **Date:** 2026-12-02
- **Decided by:** the product owner made Persian localization with full right-to-left support an active,
  high-priority requirement on 2026-12-02, reversing "English only", and left the architecture to this work.
  The choices below are this work's and the owner's to overturn. `docs/architecture/22-internationalization.md`
  is the plan; this records the foundations.

## Context

Nothing in the frontend could change language: every string was in the templates, `lib/format.ts` was fixed
to `en-US`, and `<html>` was `lang="en"` with no `dir`. The owner's requirements: a scalable i18n architecture
with fallbacks, plurals, interpolation and locale-aware formats; a language that persists for each person;
`dir` that follows it; Persian typography of the same quality as the English; RTL as architecture, not a
stylesheet patch. Two constraints come from the deployment: the security model allows no `eval`
(`default-src 'self'`, no `unsafe-eval`), and every font is carried in the image, never fetched.

## Decision 1: vue-i18n 11, composition API

Vue's own i18n library: interpolation, plurals, fallback to English for a key not yet translated, and
`Intl`-based formats when the owner settles them. Messages are JSON in `frontend/src/i18n/locales/`, compiled
when first used by vue-i18n's interpreter, **which needs no `eval`**: the built bundle contains no
`new Function` anywhere (searched, 2026-12-02). The legacy API and global components are compiled out
(`vite.config.ts`).

**What it costs, measured by building the same tree without and with it:**

| | Before | After | Change |
|---|---|---|---|
| All JavaScript | 1,873,065 B (608,126 gzip) | 1,934,817 B (629,355 gzip) | +21,229 B gzip, +3.5% |
| vue-i18n's own chunk, loaded at start | - | 51,300 B (17,765 gzip) | |
| The entry chunk | 92,986 B (33,256 gzip) | 102,649 B (37,013 gzip) | +3,757 B gzip: the messages, the wiring |

## Decision 2: the language is an appearance setting

`language` (`en` · `fa`) joins `lib/appearance-contract.json`, the file the frontend and the API share
(ADR-023). So the API validates and stores it per account with no new endpoint or table, it follows the
person to any browser, and the browser's own copy carries it to the sign-in page. `lib/appearance.ts` sets the
words and `lang`/`dir` on `<html>`; `public/theme-init.js` sets `lang`/`dir` before the first paint, so a
Persian page never flashes left to right. The switch is on the Appearance page, where a person already
chooses how the application reads; Persian is marked *preview* there while most pages are still English.

## Decision 3: Vazirmatn, first in every stack, for Arabic script only

One `@font-face`, the variable cut of Vazirmatn's Arabic-script glyphs (OFL 1.1, weights 100-900, 45.2 KB,
replacing the captcha's 49.5 KB Regular), restricted by `unicode-range` and placed first in every font stack.
Persian therefore always renders in Vazirmatn - even on the system typeface, whose Segoe UI has Arabic glyphs
of its own - while Latin falls through to the typeface the person chose, and an English page downloads no
font, as before. Persian gets ten per cent more leading on top of the person's own line spacing, and no
tracking: spacing out Persian letters breaks their joins.

## Decision 4: right to left by logical properties, enforced

Components use logical utilities (`ms-`, `pe-`, `start-`, `text-end`, `rounded-s`). A guard,
`tests/unit/lib/logicalDirection.spec.ts`, counts physical left/right utilities and properties in every
source: 357 in 84 files written before Persian, each file allowed what it had on 2026-12-02 and no more,
every other file none. The allowance can only shrink: a converted file must lower its line.

## Decision 5: dates in Persian until the owner decides the calendar

**Superseded the same day.** The owner chose Jalali with the Gregorian date on hover, and Persian digits for
quantities with Latin digits for identifiers (`22-internationalization.md`, The owner's answers); `lib/format.ts`
does so since PR #105. Kept as it was decided:

The calendar and the digits in Persian are the owner's to choose (`22-internationalization.md`). Until then a
Persian page writes dates as numbers in the Gregorian calendar (`2026-02-28`, `2026-06-14 08:31`) rather than
an English month name inside a Persian sentence; figures are unchanged. English is unchanged.

## Rejected

| Option | Why not |
|---|---|
| A home-made `t()` | Plurals, fallbacks, interpolation and missing keys re-implemented, worse |
| i18next with an adapter for Vue | Nili's choice for React; for Vue a second ecosystem and an adapter, for the same features |
| Messages precompiled at build time (`@intlify/unplugin-vue-i18n`) | Drops the compiler from the bundle, but adds a build plugin; worth it only if the 17.8 KB is ever measured to matter |
| The language in its own preference store | The appearance contract already persists per account and before sign-in |
| Fontsource's stylesheet for Vazirmatn | It registers Vazirmatn's Latin too, so putting it first would change every English page's typeface |

## Consequences

- Two message files, English the source. A component that shows words takes them from `t()`; the test setup
  installs the same i18n as `main.ts`.
- The first Persian surfaces are the top bar, the user menu, the Settings menu and the Appearance page. The rest
  of the application follows area by area (`22-internationalization.md`, Plan).
- **Not proved yet:** Persian on the VM. It deploys like any change; nothing there depends on it.

## How it was proved

Unit tests (`appearance.spec.ts`, `themeInit.spec.ts`, `messages.spec.ts`, `logicalDirection.spec.ts`, and the
API's `AppearanceTests`): each fault below was put back and its test failed; restored, all pass.

| Put back on purpose | Test that failed |
|---|---|
| The module leaves `dir` alone | `the language: sets lang, dir and the words together`, and two more |
| The pre-paint script ignores the language | `the direction before the first paint` |
| A physical `ml-2` in the top bar | `adds no physical side to any file` |
| A Persian key English lacks | `have no Persian key that English lacks` |
| A Persian placeholder that differs | `take the same values in both languages` |

In a real browser, against the dev server with the API stubbed, switching to Persian measured: `lang="fa"`,
`dir="rtl"`; the brand at the right edge and the controls at the left; Vazirmatn loaded and rendering;
`letter-spacing: normal` on headings; line height 1.5 → 1.65; no sideways scroll at 1440 or 390 px; the
account's saved appearance carrying `language: "fa"`; the choice kept across a reload; the user menu opening
inside the viewport; the switch's knob on the left when on. Switching back restored every English measure.
