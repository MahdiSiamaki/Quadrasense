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

## Decision 6: one component writes dates, and one writes identifiers (2026-12-02)

The owner's answers hold only if every page follows them. 71 components called the date formatters themselves,
216 times, and only the bar above the page had the hover. So `DateText` writes every date and
`IdentifierText` every identifier, and tests that read the sources fail on a page that does it another way.

The pages were then measured in a real browser in Persian. That found what no unit test could:

| Found | Now |
|---|---|
| **Phone numbers and IMEIs were drawn back to front**: "0912 000 0001" as "0001 000 0912", and a masked SIM with its ends swapped. On 23 of 30 Explorer, device and risk views (a build of main, clear and masked identifiers), live since PR #104 | `IdentifierText`: none of the 30 |
| A Gregorian month's count was labelled with a Jalali month, so the label stood over days it did not count. Live since PR #105 | The Gregorian month by its Persian name |
| A moment's Gregorian title named the UTC day, which is the day before for anything after 20:30 UTC in Tehran | The reader's own time zone, as the moment itself is |
| "Data throughOct 6, 2026": the space lost in five places, in English too | Words and date in one inline box |
| In exports, a Persian date without its Gregorian one, which nobody can hover there | Both, in text and on axes |

Rejected: **invisible marks in the text** (U+2066 … U+2069, or no-break spaces) to keep an identifier in order.
They would be copied with it, and an identifier goes into other systems. **A Jalali month for monthly counts**
needs the marts to count by Jalali month (`docs/backlog.md`).

## Decision 7: what turns round, and what keeps its direction (2026-12-03)

The shared components carry their own words and their own sides, so they were translated and turned before the
pages that use them. What turns follows one question: **is it read along, or measured along?**

| Turns round in Persian | Keeps left to right |
|---|---|
| A bar that grows from zero: ranked bars in a chart, a table or a list, capability bars, progress and its sweep | Time; x-y charts; a scale with a sign, whose lesser side stays on the left |
| A legend: the left corner, marks on the right of their words, entries from the right | Figures and identifiers inside any of them |
| The arrow keys in a row of choices: the left arrow goes to the next one | Password, e-mail, telephone, web address and code fields, box and button together |

- **A key is data, a name is what is shown.** The API's groups with no value - "(unknown device)", "(not stated)",
  "Other" - are named in Persian only where they are drawn; the filter, the click and the export keep the key.
- **Text the API or the worker wrote stays as written** until step 5, and isolated.
- **Persian is never slanted**: Vazirmatn has no italic. Where English slants, Persian stays upright; emphasis is
  a heavier weight.

Measured in a real browser on every shared component, in both languages, both themes, at 1440 and 390 px, with a PNG
export. That found three faults no unit test could, two of them older than Persian:

| Found | Now |
|---|---|
| Table headings in the middle of their columns, in English too: a browser centres a heading whose row says `start`, which is what `text-left` became. Live on Settings - Appearance since PR #104 | A heading follows its row (`tokens.css`) |
| On a phone, a chart's scale printed over itself: "10M20M30M" in English, a smear in Persian, whose «۱۰ میلیون» is three times as wide. 6 charts of 6 in Persian, 3 in English | `setThemedOption` leaves out a figure that does not fit, in every chart: none |
| On a phone, a long name cut off in Persian and the figure beside it in English: ECharts keeps a quarter of the width for the bars | The bars give way down to 24 px: nothing cut |

Rejected: **marks to keep ٪ on one side of its number.** Unicode places it after Persian words on the left and alone
on the right, as in other Persian software; CLDR adds none.

## Decision 8: a date is typed and picked in Jalali (2026-12-03)

The browser's date field is Gregorian whatever the page's language, and nothing on the page can change that. A Persian
reader saw «۱۴ مهر ۱۴۰۵» and had to type 10/06/2026 beside it. So `DateField` is the browser's own field in English, as
it was, and ours in Persian: a Jalali date typed as «۱۴۰۵/۰۷/۱۴» in either kind of digit, or picked from a Jalali
calendar, with the Gregorian date on hover. All 14 date inputs use it. Both give a page the same thing: `2026-10-06`,
or nothing.

| Question | Answer | Why |
|---|---|---|
| Where the calendar's rules come from | `Intl`, as the dates shown do | Published formulas disagree: 1403 is a leap year by the official calendar, 1404 by the 2820-year rule. A typed date and the same date shown would differ by a day |
| A Gregorian date pasted in | Read as Gregorian, shown as Jalali | Files are named by theirs. The years are six centuries apart, so the two cannot be mixed up |
| A date half typed | The page hears of a whole date only, and of the rest when the field is left | Some pages ask the server at every change |
| What is not a date | Counts as no date. The reason stands under the field, and the form cannot be sent | As the browser's own field, which tells the reason only when the form is sent |
| A day that is not allowed | The page is given it. The reason stands under the field, and the form cannot be sent | The same |
| The keyboard | The standard grid (WAI-ARIA), by the eye: the left arrow is the next day | |
| Where the calendar stands | Against the window, under its field or above it, always wholly inside | A card or a dialog would cut it off |

Its look follows Nili's date picker, without its switch between calendars and its days of the next month.

Every one of the 14 was then used in a real browser, in both themes, at 1440 and 390 px and in a low window. 72
calendars were opened: all inside the window and on top, the right day in focus, and Escape closing only the calendar.
36 dates were typed, and every page sent the day that was meant, the same as its English twin. That found:

| Found | Now |
|---|---|
| A calendar above its field stood 10 px to the side: its width was measured with a scrollbar | Drawn hidden, measured, then placed |
| The empty field read "day/month/year" to a Persian reader, who reads from the right | «سال/ماه/روز» in reading order |
| The line that says what is wrong ran off the window beside a field at its edge - 34 px at 1440, 28 px at 390 - and widened the page | As wide as its field |
| On a phone, the device page scrolled 140 px sideways once its identifiers were open. In English too, older than Persian | A one-column grid that cannot grow: none |
| **A headline figure past its card**: «۱۱۸٫۹ میلیون» by 59 px at 390 px, 29 at 640 and 43 at 1024. Live since PR #105 | The unit is a smaller word: none at nine widths, and English as it was |

Rejected: **a calendar library** - `Intl` already knows the calendar, and a library brings its own formula and its own
look. **Direction marks in the empty field's words**, to keep them in the order of typing: it is what made them read
backwards. **A switch to Gregorian in the field**: the owner chose Jalali, a pasted Gregorian date is understood, and
the Gregorian date is one hover away.

### Amendment of 2026-12-19: one picker in both languages (W6)

The owner approved proposal 4, version A, on 2026-12-14 (`docs/design/proposals.md`), and W6 built it. English had the
browser's calendar and Persian had ours: two looks, two behaviours, and in ours the list of years covered the days and
times read "12:00 AM" in Latin digits. The browser's field has no Jalali calendar and no periods, and its look cannot be
changed. So the browser's field in English is gone, and both languages use the same parts:

- **`DateInput`** for one day stands in all 18 places of `DateField`, in the page's calendar and digits, with a 24 px
  button that opens **`DatePanel`**, the grid of days. The month and the year open inside the panel and cover no day.
- **`PeriodField`** for a period: one button that says the chosen period in words ("Dec 1 – 13, 2026", «۱۰ تا ۲۲ آذر
  ۱۴۰۵», through `Intl.DateTimeFormat.formatRange`), the ready periods, two months side by side and, where a page needs
  them, 24-hour times in the page's digits. A ready period acts at once, a custom one on **Apply**, and the two are never
  both marked. It replaced `PeriodPicker` (Operational logs, Performance analytics), `LogDates` (Audit log) and New
  models' periods, which count back from the last day in the data.
- **`lib/calendars.ts`** holds what the two calendars do differently: months and their lengths, leap years, digits,
  names, direction, and **the first day of the week: Monday in English**, as the weekly figures are (the owner's
  addition to 4A), and Saturday in Persian. Everywhere else the product keeps Gregorian ISO dates, so the API and the
  addresses did not change.
- `DateField`, `JalaliCalendar`, `PeriodPicker` and `LogDates` are deleted.

What Decision 8 settled stands, now in English too: the calendar's rules come from `Intl` (`lib/jalali.ts`); the value is
`2026-10-06` or nothing; a page hears of whole dates only; what is not a date counts as none, and it or a day outside the
limits keeps the form from being sent and is said under the field; a pasted Gregorian date is read; the arrows follow
the eye; the panel stands wholly inside the window, follows its field, and works in a dialog.

Measured by Codex on the laptop (W6's report), then reviewed:

| Check | English | Persian |
|---|---|---|
| One list of tests for both calendars | 132 months of 2021-2031, 4,017 days round trip, leap years 2024 and 2028 | 132 months of 1400-1410, 4,017 days, leap years 1403 and 1408 |
| Focus back to the field, by choosing and by Escape | 32 of 32 each | 32 of 32 each |
| A day with a clock change (Europe, Mar 29 and Oct 25, 2026) | 23 and 25 hours | 23 and 25 hours |
| Panels wholly inside a 1280 x 720 window | 32 of 32, 16 of them in dialogs | 32 of 32, 16 in dialogs |
| Forms send what they sent | 35 of 35 earlier results, same value and validity | 35 of 35 |

Putting the faults back failed the tests that guard them: an English week from Sunday, a Jalali leap year in 1404, the
wrong arrow direction, a day past the limit, a period starting a day early.

## Decision 9: a refusal is told in the page's words (2026-12-03)

The pages before sign-in are mostly refusals, and the API writes them in English: "Incorrect username or password."
So the page takes the **reason** from the API and the **words** from its own messages. It does this only where the
reason says everything; anywhere else the API's sentence is kept, isolated, until step 5 of the plan.

| What the API sends | What the page shows | Why |
|---|---|---|
| A sign-in refused, with a code: `InvalidCredentials`, `AccountLocked` and four more | The page's words for the code (`failureWords.ts`), and when a locked account frees up | The code is the contract; the sentence beside it may be reworded |
| A code the page does not know | The API's sentence | A newer API must not leave an older page silent |
| A field that can be wrong in one way: the current password, a code | The page's words | Nothing is lost |
| A new password | The API's sentence | It may break any of the policy's rules, and the page cannot tell which |
| The captcha | "not answered", "wrong", or "this too" | The API says only that the captcha stands in the way. The page knows whether it sent an answer, and a wrong code beside it means the captcha was not what failed |
| A fault: its title or detail | The API's sentence | As everywhere, until step 5 |

- **The reason is kept, not the sentence.** A person who changes the language reads the same refusal in the other one.
- **A field for Latin letters is left to right from the start**: username, e-mail, code, key (`TextField`'s `latin`),
  as the password beside it is. A Persian page's empty field starts at the right, and the caret would jump to the
  left at the first letter.
- **The captcha stays Persian and right to left on either page**: its picture and its keys are Persian, whatever the
  words around them.
- **One function names a page** (`router/pageTitle.ts`), for its tab and its breadcrumb, in the page's language. The
  English titles beside the addresses are gone.

Checking every state of these pages also found, all older than Persian and in English too:

| Found | Now |
|---|---|
| After a refusal, three forms left the keyboard nowhere: their fields are off while a request runs, and a browser takes the focus from a field that is turned off | Back in the field that is wrong, or an empty one, or the first (`refocus.ts`) |
| "Send another code", when refused, said nothing | The reason stands in the form |
| "Signed in as A Person.Every account needs it": no space between the two sentences | A space |
| A tab took the name of a page that was not reached | It is named after the page that is open |

Rejected: **matching the API's English sentences** to Persian ones - a reworded sentence would silently turn English
again. **Asking the API for Persian now**: 198 answers in 29 files of the API, and the runtime is built without
cultures, so it is a decision of its own (step 5).

## Decision 10: the dashboard's frame; a name the product gave is stored in English (2026-12-05)

The dashboard is the first page whose words are partly its data. A template's name, the title a template or a preset
gives a card, a widget type's and a group's name are the product's words, yet a card's title is stored in the
dashboard's definition, sent to the server for an export, and written into a file's name. So:

- **A name the product gave is stored in English and shown in the reader's language.** The dashboard's
  `registry/words.ts` lists the 47 standard titles, every template's and preset's, with their messages
  (`STANDARD_TITLES`). `standardTitle` shows one in the page's language; `storedTitle` turns a shown one back, so a card
  added or configured on a Persian page is stored as it would be on an English one, and reads in English to an English
  reader. A title a person typed is theirs, kept as typed in either language. A template is exported, and its files
  named, under its English name; its heading is Persian.
- **What is searched is found by either language's name**: a widget or a group in the catalogue, a template in the
  switcher. Persian is found however a keyboard writes it: an Arabic ي and ك, Persian, Arabic or Latin digits, a
  compound with or without its joiner (`lib/search.ts`).
- **The grid runs from the right**: GridStack's `rtl`, the resize handle at the bottom-left corner, and both turned in
  place when the language changes mid-edit, with the draft and a half-typed field kept.
- **A menu opens from its button's end edge** and grows toward the inside of the page in either direction, measured
  against the page without its scrollbar. Near the window's edge it opens the other way, and keeps inside the window
  when it fits neither.
- **A name cut to its box is cut at its own end** (`truncate-name` on a `<bdi>`): an English card title on a Persian page
  loses its end, as it would on an English one, not its start.
- **The view in words** - counted by what, unknown devices shown or hidden, which days, each filter - is written from
  the view itself (`viewWords`), and a filter's value is isolated.

English was compared with main, word for word, in 231 states. Five differ, all on purpose:

| State | Was | Now |
|---|---|---|
| Undo after adding a card with no title | "Undo Add device.top" | "Undo Add Top values": a code is not a name |
| A rename refused because somebody saved first | "Conflict", the server's title | "Somebody changed this dashboard; reload it and try again." |
| A limit | "1010 characters; at most 1000." | "1,010 characters; at most 1,000." |
| The report of a dashboard that sets nothing about unknown devices | "unknown devices shown" | "unknown devices hidden", as the server counts it |
| A file name of a dashboard named in another script | `dashboard.png` | its letters kept (`backlog.md` has the server's CSV name) |

Rejected: **storing the reader's words** - a dashboard shared between a Persian and an English reader would show one of
them the other's language, and its exports would be named and audited by whoever made the card last. **Storing a
message key instead of a title**: a new format for every saved definition, a migration of the ones there are, and the
server's validation, CSV and audit changed with it, to save a list of 47 titles.

## Decision 11: the sign-in pages offer the other language (2026-12-05)

Before sign-in a page is in the language this browser used last, and a new browser opens in English: a Persian reader
signed in in English first, then found Preferences. The owner chose, on a preview of 2026-12-03, one quiet link at the
form's top end, in the frame of the sign-in and recovery pages (`AuthShell.vue`):

- **The other language by its own name** - "فارسی" on an English page, "English" on a Persian one - marked as that
  language (`lang`, `dir`), so a screen reader says it in that language and a reader who cannot read the page still
  finds theirs. The names are the account menu's (`language.en`, `language.fa`).
- **A button, not a link**: it turns the page and goes nowhere. Its box reaches 4px past its word on every side -
  40 by 27px for "فارسی", 50 by 28px for "English" - as a finger needs (WCAG 2.5.8 asks 24px), with the word where
  it was.
- **Kept in this browser**, as every appearance setting is before sign-in, and sent nowhere. At sign-in an account's
  saved settings win, and an account with none takes this browser's (`adoptAppearance`): each person's language still
  follows their account.
- **At the form's end, above its heading**: the page's own content sits in a box of its own under it, centred in what
  is left.

Rejected: **following the browser's own language** - set once, by whoever installed the browser, and it would still
leave a reader no way to change the page; **a full language control** - two languages need one word, and the account
menu holds the control once someone is in.

## Decision 12: a widget's words in the message files, by id (2026-12-09)

A widget definition held its words in English, so the catalogue and the configure form stayed English on a Persian
page. They move to the message files: a type's description, and each preset's, under the type
(`dashboard.types.<type>.description`, `.presets.<key>`); every other phrase once, by an id, under `dashboard.widget` -
units, time scopes, caveats, the labels, help and options of a widget's settings. The definition keeps the id, typed
against the English file, so an id that file lacks is a type error. A phrase several types share is written, and
translated, once: 305 messages for 33 types.

- **A value another part of the product names already** is named by a function, in the contract's order: an import's
  status (`statusLabel`) and a risk rule (`RULE_TITLES`, the Risk area's words, translated with it).
- **Each KPI's definition** is its preset's description, read from the messages by the catalogue and the card's "i".
- **A translated sentence is not isolated**: an isolate takes its direction from its first letter, and a Persian
  sentence may open with "TAC".
- **A comma-separated field takes the Persian comma** (،) as well as the Latin one: a list typed on a Persian keyboard
  became a single value.

Rejected: **the English kept in the definitions, the Persian in the message files** - two places for one sentence, and
the message rules (Persian holds no key English lacks) broken by design; **a key for every word of every type** - the
same phrase in many keys, each translated apart, and the same English drifting into different Persian.

## Decision 13: what a card draws, in the reader's language (2026-12-09, finished 2026-12-10)

What a card draws - its caption, a table's headings, a note, a chart's series, axes, legend and tooltips, and what it
says to a screen reader - moves to the message files (`dashboard.cards`, `charts`, `risk`), a group of widgets at a
time, one commit each: the overview and the devices, change and quality, risk, and operations and tools. The four were
proved together, once, as the owner asked on 2026-12-09.

- **PI's own words are translated, stored ones are not.** A device class - Smartphone, Feature phone, Tablet, IoT / M2M,
  Wearable, Other - is PI's word (`DeviceClassOf` makes it from GSMA's record), so it is named in the reader's language,
  as `bucketLabel` names a group with no value. A GSMA device type, a vendor, a model and a brand are GSMA's or the
  feed's, and shown as stored, though "Smartphone" is both. A capability is named as the configure form names it.
- **A word kept in a constant is read each time it is used**: a KPI's label and qualifiers (`kpiMetrics.ts`) and a feed
  check's name (`CHECK_LABELS`) are getters over the messages. A card reads them while it draws, so it follows a change
  of language without being drawn again, and no caller changed.
- **A sentence split around a figure is one message with plural forms**, the figure in a slot. Two English sentences
  read wrong for one day alone and now agree: "1 day is missing from the source and appears as a gap rather than an
  interpolated point" said "and appear as gaps rather than interpolated points", and "1 shaded week contains" said
  "contain".
- **A share is rounded once, as English rounds it** (`formatPercentPlain`). Persian went through `Intl`, which rounds the
  shortest decimal, and English through `toFixed`, which rounds the binary value, so a share the API sends with two
  decimals could read differently in the two languages: 88.55 was 88.5% in English and ۸۸٫۶٪ in Persian.
- **A time chart's legend is placed by `legendPlace`**: the model arrivals' at the left, read from the right, while its
  axis of time keeps left to right (Decision 7).
- **A space between a component and what follows it is written out** (`{{ ' ' }}`): Vue drops a line break between two
  components, so a sentence moved into `<I18nT>` ran into the link after it - "Oct 6, 2026.All new models".
- **The API's words are named by their code; its sentences wait.** A quality category, a risk rule's unit, a risk list's
  column, the Explorer's verdict on a plan and what a device type is of come from the API as English beside a code. The
  card names the code in the reader's language and keeps the API's English for a code it does not know, so a category
  the API adds shows rather than vanishes. A sentence that comes with no code - a risk list's reason, a run refused, an
  Explorer error, the risk tables' "not ready" - is shown as sent, isolated, until the API's own words are translated
  (doc 22, step 5).
- **A risk level, a rule's title and unit, and a capping check are getters** (`api/risk.ts`), as the KPIs' words are.
  The Risk page reads the same constants, so it names them in Persian already, ahead of the rest of that page.
- **A chart with its axis title above the plot gives the title a row of its own in Persian**: the legend moves to the
  left, where the title is (`grid.top` 52) - the feed's trend and the two risk charts, as the arrivals.
- **A card an export leaves out is named by its status where the API words it the same every time** - one that runs
  only on request, one with no data of its own (`NAMED_BY_STATUS`) - in the export dialog and on the report's card.
  Both showed the API's sentence whenever there was one, which is always, so a Persian page said why in English and
  its own words were never reached. A missing permission, a source not ready and a failure stay as sent, until step 5.
- **A table too wide for its card wraps in an export** (`wrapWideTables`, ADR-016): a copy cannot scroll, and a Persian
  date there carries its Gregorian one, so the recent imports' table lost the end of its last column in every Persian
  export. Only a table that does not fit is touched: the English exports are what they were, pixel for pixel.
- **English changed where it read wrong or disagreed with itself**, nowhere else: one of anything is one ("1 day behind
  today", "1 TAC", "1 row read", "1 day to Oct 6", "1 flagged day"); the recent imports' caption names a state as its
  badge does, "Partially completed" for "PartiallyCompleted"; the vendor table's minus sign is its chart's, where the
  table alone wrote U+2212; the quality signals chart's unit is "IMEIs, est.", where `main` lower-cased the code ("imeis,
  est."); a model's name is cut at its own end, and its TAC always shows; the export dialog says a card
  "runs only on request: run it on the dashboard and export it from its own menu", or "has no data of its own", where
  it gave the API's sentence, and the report's card for them says what its status says.

**How it was proved**, the four parts together:

- `cardWords.spec.ts` draws all 33 widget types in Persian - in an export and on the page, under every count, with
  unknown devices shown and hidden, and under each way a card can be shown, every choice of each setting, each switch
  flipped and each list of choices whole and one at a time; the risk list and the Explorer question are run, the quick
  lookup typed into - and fails on any English left that is not a code, a stored name or the API's own sentence. Beside
  it, what changed in English is asserted, and the legends' places in both directions.
- **English compared with `main`'s in 1,648 states** - the same sweep, collected by a throwaway test run on both
  checkouts. Equal but for three of the changes above: the vendor table's minus sign, the recent imports' state names
  and the signals chart's unit. The comparison found two faults every Persian check had passed: a device type's basis
  taken from the rule's family, which an export does not load, so a SIM list read "of the handset"; and the space before
  a model's TAC, lost to the rule above. Each is fixed, with a test that fails without the fix.
- **Faults put back one at a time**: 22 of 22 caught in part 1. In parts 2 to 4, 41 - a word in English, a chart's
  series or legend, a getter returning a code, a column by the API's English, a count in Latin digits, a TAC in Persian
  ones, a singular agreed as a plural, a reason worded once and kept - and 37 were caught at once. Three of the four
  missed lived in states no test drew - the vendor table's points, which take two settings at once; a rule not
  calibrated; the initial dump - and were caught once the sweep was widened to reach them. The fourth, an "n/a" on an
  all-time count's row, is two single letters, which the checks pass by design - the "i" of an information button - and
  the same row's hover text put back in English was caught.
- **The guard on translated templates** (`translated.spec.ts`) now covers every widget and the risk charts. It reads a
  `t(…)` call's first argument as what it is - a message's key, a key built from pieces, a code compared to choose one -
  and anything else there as a word, so `t('Close')`, which vue-i18n prints as it stands, fails it too. Eight faults put
  into templates it newly covers were caught.
- **The suite, the build and the pipeline's job**, on the finished branch: 87 files, 1,217 tests passed and 1 skipped;
  `vue-tsc -b` and `npm run build` clean. The frontend job, reproduced in its own image (`node:24.19.0-alpine`, from a
  cold install, as the department's pipeline runs it), had failed in each of three runs - tests in three files ran past
  their 5 s, or were upset by one that had, different ones each time - while `main` passed there. The sweep adds about
  25 s of drawing to one worker. With 60 s for each of its cases, a stop for one that runs out, and 20 s for every other
  test, the job passed three runs in a row on the final code, the first from a cold install in 130 s, and so did the
  build. The backend, which this feature does not touch, was not run here: the pipeline runs it on the push.
- **In a real browser** - Chrome, the built app, the API's answers served from fixtures: three boards holding all 33
  widget types, in both languages, at 1440 and 390 px and in the dark theme; each board exported to PNG and printed to
  PDF in both languages; and a change of language, with every chart redrawn. No English on a Persian page but codes,
  stored names, a permission's name and the API's own sentences; Latin digits only in identifiers, a rule set's
  version, a stored version label, the API's sentences and a Gregorian date beside a Jalali one; nothing drawn over
  anything, past its card or cut off, no blank chart, no error in the console. It found two faults the tests had not,
  both in Persian exports: why a card is left out, in English, and the recent imports' table cut at its card's edge in
  every PNG and print. Each is fixed; put back, the first fails four and five tests, the second a test and the browser's
  own measure of the print, which then finds the last column 190 px past its card. Two things it reported were its own
  faults: a text measured past its own element's clip, and a menu that closed, as it should, on the scroll the check's
  own click made.

Rejected: **a GSMA device type translated too**, since several read like a class: it is a stored value, as GSMA wrote it,
and the key a filter is made from; **the words kept in the constants and looked up by the caller** - every caller
changed, and one that forgot would show English with nothing to catch it; **the API's sentences translated in the browser
by matching their English** - a sentence the API rewords falls back to English with nothing to notice it, where step 5
translates it where it is written.

## Decision 14 — page coverage, messages and downloads (2026-12-12)

The two catalogues now cover every Vue template. The same key and placeholder checks apply to new pages.
Application labels, progress, accessible names and form notes follow a language change. Stable codes name
quality categories, risk rules and verdicts. For explanatory text published without codes, including the
integration OpenAPI document, match the known wording at display time. Resolve new or unfamiliar text to its
original value. Keep source keys, the stored document, technical identifiers and user-entered names unchanged.

A code or notice goes to the contact's owner in the language saved in `auth.user_appearance`. An absent
preference means English. The lookup shares the existing account read. The caller cannot select a recipient's
language. A Persian SMS keeps its verification code first in ASCII and fits one 70-character Unicode part.
A configured SMPP sender using coding 0 or 3 uses the English brief. Coding 8 and the HTTP senders can carry
Persian. Security notices retain the original incident details for investigation.

Downloads use the application's `Accept-Language`. CSV headers and rows are unchanged. The ZIP guide explains
the scope and omissions in the selected language. It retains source notes, identifiers and UTC timestamps.
File names allow letters and digits from either script, and the browser prefers the encoded `filename*`
over the ASCII fallback. `PersianExportTests` and `download.spec.ts` cover Persian dashboard file names.

The local browser check used synthetic responses, empty states and failures. It checked the Explorer, users,
roles, the permission matrix, imports, devices, risk, planning, quality and four Help pages at 320, 390 and
1920 CSS pixels in both languages and both themes. All 156 cases fit the viewport without an exposed
translation key. The Help links were also followed by keyboard. A complete review of populated pages,
live database reads and external message delivery needs the corresponding test services.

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
- **On the VM** since 2026-12-02 (PR #104, then #105 in pipeline 553). Checked there without signing in; the
  signed-in pages were checked on the laptop only.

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

**Decision 6** was proved the same way: 26 faults put back, each caught - a Gregorian month under a Jalali name, a
title that names the UTC day, an export without its Gregorian date, a page that formats a date itself, an
identifier that follows the page, marks inside it, words beside a date in a flex box, and the rest. In a real
browser, with the API stubbed: the dashboard with 21 cards, 17 pages in both languages at 1440 and 390 px, PNG and
PDF exports, and the 30 identifier views. English was compared with main on 13 views, word for word: the same.

**Decision 7**: 38 faults put back, each caught - a word typed back into a template, a name not isolated, a row
drilled by what it is called, a bar that never turns, a sweep that starts at the left, arrow keys that ignore the
page, a heading over the middle of its column, and the rest.

**Decision 8**: 72 faults put back, each caught - a leap year that never comes, 31 Mehr taken for 1 Aban, a Gregorian
date read as Jalali, half a date told to the page, a form sent with a date that is none, arrow keys that go the other
way, a calendar cut off by its card, the browser's own field on a page, and the rest. One was missed at first (a year
with no day allowed) and has its own test now. The calendar is checked against dates known from outside the program
and the official leap years, never against itself. How a figure fits its card, the device page's grid and the quiet
line in a widget's settings can be seen only in a browser, and were measured there.

**Decision 9**: 95 faults put back, each caught - the API's English shown, the captcha's words the wrong way round, a
locked account that does not say when it frees up, a username that follows the page, a tab that keeps its old name,
the keyboard left nowhere, and the rest. One was missed at first (the focus sent to a field before it was emptied) and
has its own test now. English was compared with main word for word in 60 states: 6 differ, all on purpose. In a real
browser, with the API stubbed, 25 states were looked at in both languages - light at 1920, 1440, 390 and 320 px, dark
at 1440 and 390. In the 300 views nothing was past its box, cut off, covered, on the wrong side, left in English, or
without a keyboard after a refusal; the version before fails 180 of them. On 13 pages Tab goes the same way in both
languages.

**Decision 10**: 46 faults put back, each caught - a template's title stored in the reader's language, a typed title
translated, a template exported under its Persian name, an image or a CSV named in the reader's words, a search that
finds only today's language or misses an Arabic keyboard's ي, a grid that runs from the left or turns without its
corner, a menu on the wrong side, past a phone's window or measured with the scrollbar, Undo naming a card by its code,
the report saying unknown devices are shown when the server hides them, and the rest. Five were missed at first (a
template's export name, an image's and a CSV's request name, the add dialog's preview title) and each has its own test
now. English was compared with main word for word in 231 states: five differ, all on purpose (the table above). In a
real browser, with the API stubbed, 20 states were looked at in both languages - light at 1920, 1440, 1280 and 390 px,
dark at 1440: in the 150 views nothing was past the window or its box, cut off, covered, on the wrong side, or left in
English outside what the cards draw and the catalogue's descriptions (the next step), and nothing reached the console.
A card was dragged and resized with the mouse on a Persian page and an English one, the language was changed in the
middle of an edit, and a dashboard and a template were exported as images. Found there and fixed: on a phone a menu
near the window's edge opened past it, in both languages; on a Persian phone "MSISDN + IMSI + IMEI" broke after "IMSI
+", so the line ended in "(+"; and the More menu of somebody who may not create dashboards began with a rule (main
too). Found there and not built (`backlog.md`): Edit sends a card that grew to its content to the bottom, on main too
(built the same day: `gridTops` in the dashboard's `composables/layout.ts`); and with a classic scrollbar a card
dragged on a Persian page sits the scrollbar's width from the pointer, by GridStack's own measure.

**Decision 11**: four faults put back, each caught - the page's own language named, no `lang`, no `dir`, a click that
sets the language the page is already in. In a real browser, with the API stubbed, the sign-in check of Decision 9 with
the button added: 324 views in both languages, whose only finding was the button's own first box, 19px tall - 27 and
28px now. The 240 views that show the button, clicking it included, were run again and none failed: its word ends where
the form's fields end, it sits above the heading, it is marked as the other language, a click turns sign-in and
recovery either way, and this browser keeps the choice.

**Decision 12**: the English did not change - all 231 dashboard states read word for word as before the move, and every
word of all 33 types resolves to exactly the English its definition held. Eleven faults put back, each caught - a
Persian label missing; help, an option, a unit or a caveat shown by its id; a description, or a preset's, in English
whatever the page; a description searched by its key; the Persian comma not taken; an id nothing names; a word written
into the Explorer form. Every type's settings and About panel, and every catalogue description, are checked for English
left on a Persian page. In a real browser, with the API stubbed, the dashboard's 152 views: none with a problem, once
the configure dialog's preview card was counted as card content, as on the grid - what a card draws is the next slice.

In a real browser, against the dev server with the API stubbed, switching to Persian measured: `lang="fa"`,
`dir="rtl"`; the brand at the right edge and the controls at the left; Vazirmatn loaded and rendering;
`letter-spacing: normal` on headings; line height 1.5 → 1.65; no sideways scroll at 1440 or 390 px; the
account's saved appearance carrying `language: "fa"`; the choice kept across a reload; the user menu opening
inside the viewport; the switch's knob on the left when on. Switching back restored every English measure.
