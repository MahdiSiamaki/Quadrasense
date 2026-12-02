# Internationalization: Persian, English, right to left

**Status:** an active, high-priority workstream since 2026-12-02, by the product owner's decision. It
reverses "English only, LTR" (`CLAUDE.md`, product decisions). The aim is a Persian experience as polished as
the English one, designed for Persian readers rather than translated afterwards. Translation files existing
is not done; done is reliable, polished, natural Persian at the English quality. `21-design-governance.md`
holds the design rules this works within; `23-persian-glossary.md` the terms.

## Architecture

| Piece | Decision | Why |
|---|---|---|
| Library | **vue-i18n 11**, composition mode | Vue's own i18n library: interpolation, plurals, fallback, `Intl`-based number and date formats, devtools. A home-made one would re-implement plurals and fallbacks badly. ADR-033 |
| Messages | `frontend/src/i18n/locales/en.json` and `fa.json`, nested by area; English is the source and the fallback | One file per language keeps a translator's work in one place. A key missing in Persian shows the English, never a key name |
| The person's language | **An appearance setting**, `language` (`en` · `fa`), in `appearance-contract.json` | The API already validates and stores the person's appearance per account (ADR-023), so the language follows them to any device, with no new endpoint or table |
| Before sign-in | The language last used on this device | The account is not known yet |
| Direction | `lang` and `dir` on `<html>`, set with the language | Everything under it inherits; a subtree that must stay LTR says so |
| Layout | **CSS logical properties**: `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s`/`rounded-e` | One stylesheet for both directions. A guard test fails on a new physical `left`/`right` class |
| Persian type | **Vazirmatn** (variable, OFL, carried in the image), after each Latin face in every stack | Persian always renders in Vazirmatn whichever typeface the person chose, and Latin inside Persian keeps their choice. Nili pairs Vazirmatn with Inter for the same reason. `unicode-range` keeps it off pages with no Persian |

## Rules for right to left

- **Mirror what points**: chevrons, back and forward, the sidebar's collapse control, a progress bar's fill,
  breadcrumb separators.
- **Never mirror what does not**: the brand mark, check marks, numbers, charts, clocks, media.
- **Time runs left to right in charts in both languages**, as Persian analytics tools do; titles, legends,
  tooltips and axis names are translated.
- **Identifiers stay Latin and left to right**: MSISDN, IMSI, IMEI, TAC, ICCID, keyset references, versions,
  file names, URLs, e-mail addresses, code. They are isolated (`dir="ltr"`, or `<bdi>` inside a sentence) so a
  Persian sentence cannot reorder their digits.
- **User-entered text keeps its own direction**: `dir="auto"` on fields and on cells that show it.
- **Numbers go through `lib/format.ts`**, the one door: never `toLocaleString()`. Which digits Persian uses is
  the owner's decision below.
- **No uppercase or letter-spacing on Persian.** The sidebar's group captions are uppercase in English only.
- **Persian needs more leading** than Latin at the same size; the Persian line height is set where the
  language is, not per component.

## The owner's answers (2026-12-02)

| Question | Decided | Why |
|---|---|---|
| **The calendar in Persian** | **Jalali, with the Gregorian date on hover**; English stays Gregorian | Persian readers read Jalali natively, but the data's business days, file names and every neighbouring system are Gregorian: the Gregorian date stays one hover away |
| **The digits in Persian** | **Persian digits for quantities, dates and percentages; Latin digits for identifiers and codes** | Identifiers are copied into other systems and must not change form; quantities read naturally in Persian digits. Vazirmatn carries both at their own code points, so it is a formatting choice per value, as Nili does it |
| **The default language** | **English**; each person chooses, and the choice follows their account | Today's users read English; no one wakes up to a changed interface |

## Translation

Natural, professional Persian, not word for word. Technical terms people already use in English stay in
English (API, SIM, eSIM, IMSI, IMEI, TAC, OAuth, CSV); a Persian term with its English beside it where that
helps; a short Persian term over a long literal one. The glossary records every choice so the same thing
has one name everywhere. A layout that a translation does not fit is fixed in the layout or with a shorter
term, never by shrinking text or hiding content.

Not translated: stored values, identifiers, database keys, API contracts, log messages, audit codes, and
data people entered.

## Plan

| Step | What | State |
|---|---|---|
| 1 | Foundations: the library, the language setting, `lang`/`dir`, Vazirmatn in every stack, the switch in Appearance (marked *preview* until coverage is real), message-file checks, the guard against physical direction classes | **Done** 2026-12-02 (ADR-033) |
| 2 | The shell and navigation (after the sidebar decision), the sign-in pages | The shell **done** 2026-12-02 (the sidebar, the bar above the page, the account menu with theme and language - ADR-034); the sign-in pages not started |
| 3 | Shared components and formats (after the calendar and digits decisions) | The formats **done** 2026-12-02 (`lib/format.ts`); shared components next, first one that shows a date with its Gregorian title |
| 4 | Pages, one area at a time: Dashboard and its widgets, Explorer, Devices, Risk, Planning, Imports, Data quality, Settings, Help, Profile | Not started |
| 5 | Text the API produces for people: messages shown on pages, e-mail and SMS, exports | Not started |
| 6 | Both languages checked end to end: layout, overflow, keyboard, contrast, charts, both themes, phone to desktop | Not started |

## Coverage

Updated with each step.

| Area | Persian | RTL-correct |
|---|---|---|
| The sidebar and the bar above the page: navigation, breadcrumbs, uploads, freshness | Yes | Yes |
| The account menu, with the theme and the language | Yes | Yes |
| Dates and figures (`lib/format.ts`): Jalali, Persian digits for quantities, Latin identifiers; the Gregorian on hover in the bar only, so far | Yes | Yes |
| Settings: its menu and groups | Yes | Yes |
| Appearance, with its preview | Yes | Yes |
| The switch (`Toggle`) | Yes | Yes |
| Everything else | No: English, inside a right-to-left page | 84 files hold 357 physical sides (the guard's baseline) |

![The Appearance page in Persian, right to left](../assets/persian-preview-appearance.png)

## Working on it

- **A page that shows words** takes them from `t()` (`useI18n()`), with the key in both message files when the
  Persian is known and in English alone until then. `tests/unit/i18n/messages.spec.ts` fails on a Persian key
  English lacks, a placeholder or plural form that differs, an empty message, or an Arabic ي or ك.
- **A date inside a Persian sentence is isolated** with U+2068 and U+2069, written as the escapes `⁨` and
  `⁩` in `fa.json` so the next editor can see them. Edit the file as text: a JSON tool that rewrites it
  turns them back into invisible characters.
- **Dates and figures in Persian follow the owner's answers**, all in `lib/format.ts`: `formatDate` and
  `formatDateTime` write Jalali with Persian digits, and a date shown in Persian carries `gregorianTitle` as its
  title, the Gregorian one hover away - so far only the bar's "data through"; the other 158 places a page writes
  a date gain it with step 3's date component; quantities and percentages take Persian digits; `formatImei`,
  `formatMsisdn` and `formatSequence` keep Latin digits. A new kind of identifier gets a formatter of its own
  rather than `formatFull`.
- **Converting a file to logical properties** lowers its line in `tests/unit/lib/logicalDirection.baseline.json`
  (`UPDATE_DIRECTION_BASELINE=1 npx vitest run tests/unit/lib/logicalDirection.spec.ts`).
- **Check it in a browser in both directions** before calling it done (`21-design-governance.md`, Quality bar).
