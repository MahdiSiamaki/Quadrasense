# Internationalization: Persian, English, right to left

**Status as of 2026-12-12** — Persian and English are supported across the desktop application.
New pages and messages ship in both languages. The checks below cover real desktop sessions
and the automatic tests that protect the language, calendar and layout rules.
See `21-design-governance.md` for the supported screens.

## Architecture

| Piece | Decision | Why |
|---|---|---|
| Library | **vue-i18n 11**, composition mode | Vue's own i18n library: interpolation, plurals, fallback, `Intl`-based number and date formats, devtools. A home-made one would re-implement plurals and fallbacks badly. ADR-033 |
| Messages | `frontend/src/i18n/locales/en.json` and `fa.json`, nested by area; English is the source and the fallback | One file per language keeps a translator's work in one place. A key missing in Persian shows the English, never a key name |
| The person's language | **An appearance setting**, `language` (`en` · `fa`), in `appearance-contract.json` | The API already validates and stores the person's appearance per account (ADR-023), so the language follows them to any device, with no new endpoint or table |
| Before sign-in | The language last used on this device; the sign-in and recovery pages offer the other one by its own name (the owner, 2026-12-05) | The account is not known yet. At sign-in an account's saved settings win, and an account with none takes this device's |
| Direction | `lang` and `dir` on `<html>`, set with the language | Everything under it inherits; a subtree that must stay LTR says so |
| Layout | **CSS logical properties**: `ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `text-start`/`text-end`, `border-s`/`border-e`, `rounded-s`/`rounded-e` | One stylesheet for both directions. A guard test fails on a new physical `left`/`right` class |
| Persian type | **Vazirmatn** (variable, OFL, carried in the image), after each Latin face in every stack | Persian always renders in Vazirmatn whichever typeface the person chose, and Latin inside Persian keeps their choice. Nili pairs Vazirmatn with Inter for the same reason. `unicode-range` keeps it off pages with no Persian |

## Rules for right to left

- **Latin words inside Persian messages.** At load time `i18n/index.ts` adds a right-to-left mark
  (U+200F) before an initial Latin word in each plural choice and after a Latin word immediately before
  `،`, `؛` or `:`. This keeps names in reading order in lists and gives a title in `bdi` the right
  direction. Keep the source messages free of additional marks. Use `withoutDisplayMarks` when translated
  text leaves the page, including recovery files, inventory reports, downloads and clipboard selections.

- **Mirror what points**: chevrons, back and forward, the sidebar's collapse control, breadcrumb separators.
- **Never mirror what does not**: the brand mark, check marks, numbers, clocks, media.
- **A bar that grows from zero starts where the page starts**: ranked bars (in a chart, a table or a list),
  capability bars, a progress bar and its sweep. In Persian that is the right, with the names beside it.
- **A scale keeps its direction**: time runs left to right in charts in both languages, as Persian analytics
  tools do, and so do x-y charts and a scale with a sign, whose lesser side stays on the left.
- **A chart's words are translated** - series, axes, tooltips. Its legend moves to the left corner in Persian, each
  mark on the right of its word and the entries read from the right.
- **Arrow keys follow the eye**: in a row of choices the left arrow goes to the next one in Persian, and in a
  calendar to the next day.
- **A Persian week starts on Saturday**, and a Persian calendar is read from the right.
- **No slanted Persian.** Vazirmatn has no italic, and a browser's imitation is ugly: where English slants, Persian
  stays upright, and emphasis is a heavier weight.
- **Identifiers stay Latin and left to right**: MSISDN, IMSI, IMEI, TAC, ICCID, keyset references, versions,
  file names, URLs, e-mail addresses, code. They are isolated (`dir="ltr"`, or `<bdi>` inside a sentence) so a
  Persian sentence cannot reorder their digits.
- **User-entered text keeps its own direction**: `dir="auto"` on fields and on cells that show it. An empty field with automatic
  direction runs left to right in every browser and tears a Persian hint apart, so `FieldInput` leaves an empty one to the page.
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
| **The other language before sign-in** (2026-12-05) | **Offered on the sign-in and recovery pages**: the other language's own name at the form's top end, marked as that language | A new browser opens in English, and a Persian reader had to sign in in English before finding Preferences. ADR-033, Decision 11 |

## Translation

Natural, professional Persian, not word for word. Technical terms people already use in English stay in
English (API, SIM, eSIM, IMSI, IMEI, TAC, OAuth, CSV); a Persian term with its English beside it where that
helps; a short Persian term over a long literal one. The glossary records every choice so the same thing
has one name everywhere. A layout that a translation does not fit is fixed in the layout or with a shorter
term, never by shrinking text or hiding content.

Identifiers, database keys, API contracts, audit codes and text that people entered keep their original
values. A page may translate a recognised message for display. Storage, downloads and the original
diagnostics remain unchanged.

## Plan

| Step | What | State |
|---|---|---|
| 1 | Foundations: the library, the language setting, `lang`/`dir`, Vazirmatn in every stack, the switch in Appearance (marked *preview* until coverage is real), message-file checks, the guard against physical direction classes | **Done** 2026-12-02 (ADR-033) |
| 2 | The shell and navigation (after the sidebar decision), the sign-in pages | The shell **done** 2026-12-02 (the sidebar, the bar above the page, the account menu with theme and language - ADR-034); the sign-in pages **done** 2026-12-03 (ADR-033, Decision 9) |
| 3 | Shared components and formats (after the calendar and digits decisions) | The formats **done** 2026-12-02 (`lib/format.ts`); **dates and identifiers done** 2026-12-02, on every page, chart and export (ADR-033, Decision 6). The shared components' own words and sides **done** 2026-12-03 (ADR-033, Decision 7). The date field **done** 2026-12-03: a Jalali date, typed or picked (ADR-033, Decision 8) |
| 4 | Pages, one area at a time: Dashboard and its widgets, Explorer, Devices, Risk, Planning, Imports, Data quality, Settings, Help, Profile | The dashboard's frame **done** 2026-12-05: the page, its dialogs, the lens bar, the switcher, a card's frame, menu and grid, and the report an export draws (ADR-033, Decision 10). The catalogue and a widget's settings **done** 2026-12-09: every description, unit, time scope and caveat, and every label, help and option (Decision 12). What each widget draws **done** 2026-12-10, in four parts: the overview and devices, change and quality, risk, and operations and tools (Decision 13). The remaining page templates, inline options and form notes moved to the two catalogues on 2026-12-12 (Decision 14). The physical direction baseline is empty. |
| 5 | Text the API produces for people: messages shown on pages, e-mail and SMS, exports | Account mail and SMS, security notice headings, the CSV archive guide, permissions, report labels, API reference and known validation messages added on 2026-12-12. A card's cautions in a picture or a printout, and why a card is missing from one, on 2026-12-24 (`reportText`). Unrecognised service prose, original incident details, and the notes the server writes in the CSV archive's guide remain verbatim. |
| 6 | End-to-end desktop checks in both languages and themes | Passed on the local stack on 2026-12-12. The scenarios and their limits are recorded below. |

## Coverage

Updated with each step.

| Area | Persian | RTL-correct |
|---|---|---|
| The sidebar and the bar above the page: navigation, breadcrumbs, uploads, freshness | Yes | Yes |
| The account menu, with the theme and the language | Yes | Yes |
| The sign-in pages: signing in, the captcha, the second step, recovery, a demanded password or authenticator, no access | Yes, including the password length, history and name rules | Yes |
| The name of every page, on its tab and in the breadcrumbs | Yes | Yes |
| Dates, on every page, chart and export: Jalali, with the Gregorian one on hover; in an export, beside it | Yes, including fixed dates in prose | Yes |
| Dates to type or pick, all 14 of them: a Jalali field and calendar, with the Gregorian date on hover | Yes | Yes |
| Figures (`lib/format.ts`): Persian digits for quantities and percentages | Yes | Yes |
| Identifiers, clear or masked: numbers, SIMs, ICCIDs, handsets | Latin digits, as decided | Yes |
| Raw text: rejected lines, file previews, stored paths, code blocks, file names | As it is | Yes |
| Settings: its menu and groups | Yes | Yes |
| Appearance, with its preview | Yes | Yes |
| Shared components (`src/design-system/`): the four states, paging, dialogs, text fields, switches, choices, progress, an import's timeline and statuses, figures, ranked tables, the shared charts | Yes | Yes |
| The dashboard's frame: the page, its dialogs, sharing, the lens bar, the switcher, a card's frame and menu, the grid, the report an export draws | Yes; the names the product gives - templates, standard cards, widget types, groups - in either language, stored in English. What a card draws: below | Yes; the grid runs from the right and resizes by the bottom-left corner |
| The catalogue (Add widget) and a widget's settings (Configure): descriptions, units, time scopes, caveats, labels, help, options | Yes, including the Explorer condition editor and the risk rule titles | Yes |
| All 37 cards, on screen and in reports | Yes, including recognised risk reasons. Brands, GSMA types, file names and unrecognised diagnostics keep their original wording. | Ranked bars follow the language. Time runs left to right. |
| Explorer, devices, lookups, timeline, risk, quality, network planning, identifier exports, notifications and notes on days | Page text, named fields, filters, plan explanations and known report categories in both languages | Logical layout and LTR identifiers |
| Imports, profile, sessions, users, roles, permissions, audit, security and integration clients | Page text, form notes, permission explanations and progress in both languages. Original audit records and technical diagnostics are retained. | Logical layout, code blocks and paths keep their own direction |
| Help and API reference | Guides and the current integration document's explanatory text. The OpenAPI download, identifiers, examples and endpoint paths are unchanged. | LTR code inside the reader's layout |

![The Appearance page in Persian, right to left](../assets/persian-preview-appearance.png)

## Desktop verification on 2026-12-12

Chrome signed in with a temporary local account, enrolled an authenticator and used the development API,
PostgreSQL and ClickHouse. The account and its private dashboards were removed after each run. There were
no API stubs in this pass. Language and theme were saved on the account before loading each group.

- **276 desktop cases** covered 23 pages in English and Persian, light and dark, at 1280, 1440 and 1920
  CSS pixels. The pages were the dashboard, Explorer, device list, device details, new models, risk,
  planning, data quality, imports, profile, appearance, users, roles, permissions matrix, audit,
  security, campaign lists, API clients, device image review and all four Help pages.
- After the responses and chart redraws, the main pages fit the viewport. The checks included
  document language and direction, keyboard focus with Tab, rendered canvases and untranslated
  service prose. On the device detail page, 200 identifier elements per view stayed on one line,
  left to right with Latin digits. The test recorded counts only.
- With a 10 px scrollbar GridStack 14 displaced a Persian card by 10 px relative to the same drag
  without a scrollbar. The corrected box followed the same path with either scrollbar setting.
  A drop 3 px inside the intended column was saved and restored there after reloading in both languages.
- Recent imports produced a PNG and a print PDF in each language. All five file names in each print
  view fit their boxes. The shared contrast tests check accent colours in both themes.

This was a desktop pass over the listed flows. Delivery tests capture messages locally. A real SMS gateway,
external mail delivery and a complete accessibility audit are outside that verification.

## Working on it

### Complete messages and their sources

Use one key for the whole sentence in each language. Give values descriptive names. Pass the raw count
to the plural selector and the formatted quantity to the named place in the message. A date, identifier,
link or emphasised label goes in a named slot of `<I18nT scope="global">`. Use `DateText` and `IdentifierText`
inside those slots. The translator chooses their order, including the spaces and punctuation. A stand-alone
unit after a figure can remain a label. Never trim a word off the translated duration to fit another sentence.

| Source | How the page chooses the wording | What remains available |
|---|---|---|
| A response written on request | Return a stable code and its values beside the original text. The generic processing error uses `titleCode`. Risk and planning use `staleCode`, with `dataThrough` for the newer delivery. Risk and new models use `notReadyCode` with `settingsProblems` for invalid risk settings and `daysWritten` and `daysInLog` for first appearances in progress. Pages and dashboard cards read the same explanations. TAC activation uses `messageCode` with the version labels. Skipped archive entries carry `reasonCode` and an optional `format`. | Existing response fields, including the English sentence |
| A stored sentence | `i18n/stored.ts` matches a complete pattern only within the given source. `StoredText.vue` renders named values in notices, audit chain problems, image evidence and import history. | The original record, including any unknown diagnostic |
| A built-in role | Match the seeded role code and the corresponding original name or description. A name alone is ambiguous. | A custom or edited value exactly as entered |
| Other data | Keep names, GSMA classifications, unknown text and source values intact. | The original filter and export values |

Keep `tests/unit/i18n/serviceSources.spec.ts` in step with each producer and test the code, values and
existing text together at the response boundary. `wholeSentences.spec.ts` checks the edges of screen
messages and detects adjacent translations in Vue prose. Review the rendered result in both languages
as well. The tests cannot determine the grammatical meaning of arbitrary text.

### Translation and layout checks

- **Add both translations together.** Components use `t()` from `useI18n()`. The language tests check
  identical key sets, nonempty translations, placeholders, plural forms and Persian letter forms.
- **Every Vue template in `src` is checked** by `tests/unit/i18n/translated.spec.ts`, including accessible names,
  field notes and labels in inline lists. Keep copied commands and technical tokens in LTR code elements.
- **Use codes where the API supplies them.** For PI's own uncoded labels, `i18n/service.ts` matches the English
  text and displays its translation. Keep source values for filtering and export. A changed sentence without a
  recognised translation remains readable in its original form. The API client keeps the original `rawProblem`.
  `tests/unit/i18n/serviceSources.spec.ts` checks the wording against C#, permission seeds and OpenAPI.
  Rewording a sentence requires updating its English match and reviewing its Persian meaning. Generated
  messages are listed separately, with actual server templates exercised for password, plan and band text.
  `AccountRecoveryTests` and `OperationsTests` save the language in PostgreSQL and check the messages
  captured for different accounts.
- **A group with no value is named by `bucketLabel`** (`lib/buckets.ts`): the API's "(unknown device)", "(not
  stated)", "Other". The name is only what is shown; the key stays data, because a filter is made from it. Every
  other key is stored - a vendor, a model - and is shown as stored.
- **A stored name, or a sentence the API or the worker wrote, is isolated**: `<bdi>` on a page, `isolated()` in a
  chart or a `title`. Otherwise "Galaxy S24+" loses its plus to the other end and an English full stop jumps to the
  front. An isolate takes its direction from its first letter, so **a Persian label that may be isolated starts with
  a Persian word**: «کد TAC ناشناس», not «TAC ناشناس», whose two words would swap.
- **A refusal is told in the page's words** where the API's code or field says all there is to say: the sign-in pages'
  `failureWords.ts` is the pattern (ADR-033, Decision 9). Keep the reason, not the sentence, so that the words follow
  the language. The API's own sentence goes in a `<bdi>`.
- **Several names in a row** are each in a `<bdi>`, with `t('lists.separator')` between them: one `<bdi>` around them
  all would list them from the left.
- **A field for Latin letters is `latin`** (`TextField`); a password, an address, a number and a code already are.
- **A name the product gave is stored in English and shown in the reader's language**: a template's, a standard card's
  (`STANDARD_TITLES` in the dashboard's `registry/words.ts`), a widget type's, a group's. `standardTitle` shows one,
  `storedTitle` turns what was shown back into what is stored, and `cardTitle` names a card. The server and a file's
  name get the stored name, so a dashboard reads the same to everyone who opens it. A name a person typed is shown
  and stored as typed, in either language.
- **A list searched in the browser finds either language's name**: what is translated is searched through
  `inEveryLanguage(key)`, and every search goes through `matchesSearch` (`lib/search.ts`), which also takes an Arabic
  keyboard's ي and ك, Persian, Arabic or Latin digits, and a compound with or without its joiner.
- **A name cut to fit is `truncate-name` on a `<bdi>`** (`tokens.css`): it is cut at its own end. `truncate` cuts at
  the end of the page's line, which on a Persian page is an English name's start: "Top vendors by movement" showed
  as "…by movement". No unit test can see where a text is cut, so look in a browser.
- **A panel opens from its button's end edge** and grows toward the inside of the page, in either direction
  (`ActionMenu`'s `align`), measured against the page without its scrollbar. Near the window's edge it opens the
  other way, and keeps inside the window when it fits neither: on a phone the More menu, first in the second row of
  buttons, opened 144px past the window in both languages until the browser check found it.
- **The dashboard's grid runs from the right on a Persian page** (GridStack's `rtl`), resized by the bottom-left
  corner, and turns in place when the language changes while a dashboard is being edited.
- **A group read from the left keeps to one line** (`whitespace-nowrap` on its `<bdi>`). Where it wraps on a Persian
  line, each line shows its own part: "(MSISDN + IMSI + IMEI)" broke after "IMSI +" on a phone, so the line ended in
  "(+" and the next began "IMEI)". `IdentifierText` keeps each value on one line without changing the copied text.
- **A page has a `titleKey`** in the router: its name on the tab and in the breadcrumbs.
  `tests/unit/features/shell/pageTitles.spec.ts` fails on a page without one.
- **A slide follows the page through `--flow`** (1, or -1 right to left): `translate: calc(-40% * var(--flow)) 0`.
  There is no logical property for a translation.
- **A chart's legend is placed by `legendPlace(series)`** (`lib/chart-legend.ts`). Its scale needs nothing:
  `setThemedOption` leaves out the figures that would be printed over each other. «۱۰۰ میلیون» is three times as wide
  as "100M".
- **A table's heading follows its row** (`th { text-align: inherit }` in `tokens.css`). A browser centres a heading
  whose row says `start`, so `text-left` turned into `text-start` moved every heading to the middle.
- **A date inside a Persian sentence is isolated** with U+2068 and U+2069, written as the escapes `\u2068` and
  `\u2069` in `fa.json` so the next editor can see them. Edit the file as text: a JSON tool that rewrites it
  turns them back into invisible characters.
- **A text is isolated once.** `plainDay`, `plainRange`, `formatDateBoth` and `formatDateTimeBoth` bring their own
  marks. Two marks directly inside each other tear the text in Vazirmatn, though not in Segoe UI: every card of a
  Persian export had its day at the wrong end, "آبان ۱۴۰۵ (2026-10-31)۹", until 2026-12-24. On a page `DateText`
  needs no mark at all.
- **A date on a page is `DateText`**, and a list of days `DayRuns` (`frontend/src/design-system/`). In Persian
  they write the Jalali date and carry the Gregorian one as the hover; "2 hours ago" carries the moment it stands
  for, in both languages. `tests/unit/lib/dateText.spec.ts` fails on a page that formats a date itself, prints one
  as the API sent it, or asks the browser to format it. Where there is no hover - a `title`, a chart's tooltip, a
  sentence made in code - the formatters whose names end in `Both` write the two calendars together.
- **DateInput** takes and gives a Gregorian ISO day such as `2026-10-06`, or an empty string.
  English shows that spelling. Persian shows «۱۴۰۵/۰۷/۱۴» and accepts either set of digits and a pasted
  Gregorian day. A partial day stays in the field while typing. On leaving, unreadable input clears the
  model and a date outside the limits keeps its value. Both mistakes prevent submission and say why.
  `tests/unit/design-system/DateInput.spec.ts` checks both languages and rejects native date fields.
- **DatePanel** uses `lib/calendars.ts` for the two calendars, including their week starts, digits, direction,
  month lengths and spoken dates. English weeks start on Monday and Persian weeks on Saturday. Left moves
  to the next day in Persian. Page Up and Page Down move by month, or by year with Shift. Home and End go to
  the ends of the week. The Jalali conversion in `lib/jalali.ts` follows the same Intl calendar as DateText.
- **PeriodField** names a ready period or gives the chosen dates with shared month and year written once.
  A rolling time range uses elapsed minutes. A custom archive range includes the last selected minute.
  Audit dates run to the next local midnight, so a change of clock can make a day 23 or 25 hours.
  New models counts back from the last delivered day, including that day.
- **A short figure's unit is a word in Persian**: "118.9M" is «۱۱۸٫۹ میلیون». Where the figure is large, take
  `compactParts` and draw the word smaller, as `KpiCard` does.
- **In an export nothing can be hovered**, so there `DateText` writes both dates, never broken at a hyphen, and
  "2 hours ago" becomes the moment. A chart's axis carries the Gregorian date on a second line (`axisDay`).
- **What is counted by Gregorian month keeps that month's name**, in Persian too: "فوریهٔ ۲۰۲۶", not
  "بهمن ۱۴۰۴". February 2026 is 19 days of Bahman and 9 of Esfand, so a Jalali name would stand over days it does
  not count. The month marks under an axis of days are Jalali, because they only help a person find a day.
- **An identifier on a page is `IdentifierText`**: a number, a SIM, an ICCID or a handset, clear or masked. It is
  isolated and left to right, and nothing is added to the text, because the text gets copied.
  `tests/unit/lib/identifierText.spec.ts` fails on a page that writes one another way. Digits alone, such as a
  TAC, cannot turn round and need nothing. A field that takes only identifiers is `dir="ltr"`.
- **Other text that must keep its order**: a raw line, a path or a secret is `<bdi dir="ltr">` (a field,
  `dir="ltr"`); a file name is `<bdi>`, whose first letter decides; `<pre>` is left to right everywhere
  (`tokens.css`).
- **Words and the date or identifier among them share one inline box.** In a flex or grid box each is an item of
  its own, and the space between is dropped: "Data throughOct 6, 2026". `Button` is such a box.
  `tests/unit/lib/flexSentences.spec.ts` fails on it.
- **Figures** go through `lib/format.ts`: quantities and percentages take Persian digits; `formatSequence`, like
  the identifiers, keeps Latin ones. A new kind of identifier is a kind of `IdentifierText`, never `formatFull`.
- **Fixed ISO dates in English prose** have both calendar equivalents in Persian. The date check in
  `messages.spec.ts` uses `Intl` to check the day and month, including both ends of a range.
- **Converting a file to logical properties** lowers its line in `tests/unit/lib/logicalDirection.baseline.json`
  (`UPDATE_DIRECTION_BASELINE=1 npx vitest run tests/unit/lib/logicalDirection.spec.ts`).
- **A widget's words are in the message files, by id** (ADR-033, Decision 12): its description under its type
  (`dashboard.types.<type>.description`), every other phrase once under `dashboard.widget` - units, time scopes,
  caveats, labels, help, options. The definition names the id, and an id the English file lacks is a type error;
  `catalogueWords.spec.ts` fails on an id Persian lacks or one nothing names. A value another part of the product
  names already (an import's status) is named by a function instead.
- **A translated sentence is not isolated.** An isolate takes its direction from its first letter, and a Persian
  sentence may open with "TAC"; `<bdi>` is for a name or a code, never for the page's own words.
- **PI's own words are translated, what is stored is shown as stored** (ADR-033, Decision 13). A device class is PI's
  (`DeviceClassOf`); a GSMA device type, a vendor, a model and a brand are GSMA's or the feed's. A capability is named as
  a widget's settings name it (`widgetWords.option`).
- **A word kept in a constant object is a getter** over the messages (`get label() { return word(...) }`), so whatever
  reads it while drawing follows the language: a KPI's label, a feed check's name, and a risk level, rule, unit and
  check (`api/risk.ts`). A word read once, when a component starts, stays in the language the page had then.
- **Keep risk evidence in full.** `riskReason` uses the reported level, value and threshold and carries over
  the reporting window, rule version, secondary threshold and evidence limitations in the recognised formats.
  An unfamiliar explanation falls back to the original. Never evaluate the rule in the browser.
- **A figure in a sentence is a slot**, and the sentence one message with plural forms (`<I18nT :plural>`), never words
  joined around a figure in a template. English chose a verb by the figure in some sentences and not in others.
- **Vue drops a line break between two components**: a sentence in `<I18nT>` and a link after it need `{{ ' ' }}`
  between them, or they run together. So does text that a gap separates on screen: the gap is not in the text that is
  copied or read aloud - "Galaxy A26· 35672854".
- **A chart with its axis title above the plot** gives the title a row of its own in Persian (`grid.top` 52), since
  the legend moves to the left, where the title is. An arrow is part of its message and points the way the language
  reads: "Open the lists →", "باز کردن فهرست‌ها ←".
- **`translated.spec.ts` reads a `t(…)` call's first argument as a key** - a message's key, a key built from pieces
  whose start begins one, or a code compared to choose one (`t(open ? 'a.b' : 'c.d')`). Anything else there is a word:
  vue-i18n prints a key it lacks as it stands, so `t('Close')` writes English on a Persian page.
- **`cardWords.spec.ts` draws every card** from `cardFixtures.ts` - in an export and on the page, under every count,
  with unknown devices shown and hidden, and every choice of its settings; a card that runs on request is run, and the
  quick lookup is typed into - and fails on English left on a Persian page: a word, a chart's name, a tooltip. The
  fixtures word the API's categories as the API does, so a category named by its English shows. A new widget type adds
  its figures to the fixtures.
- **A fixed date in a sentence** is written in Jalali with the Gregorian beside it, both in Persian digits - "۵ مرداد
  ۱۴۰۵ (۲۷ ژوئیهٔ ۲۰۲۶)" - since a sentence has no hover; take both from `Intl` (`fa-IR-u-ca-persian`), never by hand.
- **Check it in a browser in both directions** before calling it done (`21-design-governance.md`, Quality bar).
