# Interface audit, December 2026

**Audited** 2026-12-13: `main` at `9ba7624`, the version the department VM was running that day.

**How.** The running application on the laptop's real data, read only: 44 pages and tabs in Chrome, 158 captures (English
and Persian in light at 1440 px, English in dark at 1280, and the widest pages at 1920 in both), and 14 dialogs opened and
closed without submitting. A script measured each page ([`measure-page.js`](../../tools/design-audit/measure-page.js)), a
second one counted the source ([`inventory.md`](inventory.md)), and every capture was then looked at. All 44 Persian pages were also checked
for text in the wrong order.

**Scrollbars.** A browser run by a script hides them, so these captures show none. All 44 pages were measured again with the
10 px ones the application draws on Windows, in both languages at 1280 and 1440 px: the same boxes scroll and no page scrolls
sideways. What a table hides past its edge is 10 px more on a desk than written here.

**Not covered.** 17 dialogs that need data of one's own (sharing, deleting, issued secrets and others). The first-sign-in and
two-step pages. Phones, which are outside the product. A real screen reader: names, roles and focus were checked in the
page, and nobody listened to it. The speed of the server, which this work does not touch.

Nothing in the product was changed. What to do about each finding is in [`proposals.md`](proposals.md).

## The answer in short

1. **One chart shows wrong figures.** Network planning's trend adds up every run of the same delivery, so it can show four or
   five times the real number. This comes before any design question.
2. **The inconsistencies have one cause.** The product has 28 good shared components and none for fields, lists, check boxes,
   search, tables, headings, status labels, warnings or help. Pages write those by hand: 47 lists in 12 ways, 58 fields in 16,
   81 buttons in 35.
3. **The work starts too low.** A page's name is written two or three times, then explained, then filtered. Content begins 112 to
   563 px down a screen of 900.
4. **The answer is sometimes off the screen.** On the risk lists, the column that says why a SIM is listed is 978 px past the edge,
   and 1,472 px in Persian.
5. **The explanations are good and in the wrong place.** 665 texts of 12 words or more are printed on the pages, while seven
   modules have no page in Help.

## What is good, and stays

- **No page scrolls sideways**, in either language, at any of the three widths, and none at the largest text size (looked at in
  1280 and 1440 px). No page raised an error.
- **One rhythm.** 20 px between blocks on every page.
- **Right to left is real**, not mirrored by luck: identifiers stay left to right, dates are Jalali with the Gregorian on hover, digits
  follow the rule.
- **Words are readable.** Outside the figures listed below, all text passes 4.5:1 in both themes.
- **Dialogs agree with each other**: one frame, one order of buttons, consequences in plain words.
- **Rows that open on a click have a real button inside**, so a keyboard can open them too.
- **The product says what it does not know**: estimated, not proven, masked, unknown. No proposal may weaken this.

## Issues, by priority

**High**: a wrong figure, an answer people cannot find, or an accessibility rule broken on many pages. **Medium**: it costs time, or
reads as a different product. **Low**: small. *System* means one cause behind many pages. *Page* means one place.

| # | Issue | Kind | Root cause | Where | Answer |
|---|---|---|---|---|---|
| **H1** | The planning trend shows several times the real figures | Page | One row per run, added up by delivery | Network planning: 2G/3G sunset, eSIM | 10, F1 |
| **H2** | A page's name is written two or three times, and the work starts 112 to 563 px down | System | Bar, page and tab each write a title | All 42 signed-in pages | 1 |
| **H3** | Labels touch their fields (0 px on 15 fields), and fields on one row differ in height | System | No shared field, list, check box or search | Audit log and Operational logs most; 39 files | 3, 9 |
| **H4** | The reasons for a risk are past the edge of the table | Page | 15 columns in a table that scrolls | Three risk lists | 8 |
| **H5** | The method is printed above the figures, and Help is missing for seven modules | System | Nowhere else to put an explanation | Planning, Risk, Dashboard, Explorer, Data quality, Monitoring, Devices | 5 |
| **H6** | Dashboards have holes of up to 840 px, and cards that scroll inside themselves | System | 22 of 33 widget types have a fixed height | Main dashboard, four templates, personal dashboards | 7 |
| **H7** | 706 targets are smaller than 24 px, and the edge of a field has a contrast of 1.29:1 | System | Links and buttons sized by their text; fields use the border colour of cards | 32 pages | 9 |
| **M1** | Two breadcrumbs, or a breadcrumb and a back link | System | The bar and the page each add one | Device, User, Role, Permission matrix, New models, Import | 1 |
| **M2** | Three kinds of tabs, and Risk's has no address | System | The segmented control stands in for tabs | Risk, Network planning, Explorer | 2 |
| **M3** | Filters act in four different ways | System | Each page wrote its own | Operational logs, Audit log, Planning, Risk | 3 |
| **M4** | Two date pickers with two behaviours | System | The browser's field in English, ours in Persian | 11 files | 4 |
| **M5** | 225 notes appear only under a mouse pointer | System | `title=` used for explanations | 94 files | 5 |
| **M6** | The same warning up to seven times on one page; a definition printed where it does not apply | System | Each card carries its own | Security & Risk template; every dashboard | 5, 7 |
| **M7** | Links that do something stand inside sentences | System | No place for a page's actions | 16 links in 14 files, New models among them | 6 |
| **M8** | Pages jump while they load | System | The place held for content is not its final height | Templates, Device images, Data quality, Risk, Audit log | 7, 9 |
| **M9** | English on Persian pages | System | Sentences written by the server, or kept as data | Roles, imports, alerts, images, errors, risk warning | 10, F3 |
| **M10** | Words that run together | System | Sentences put together from pieces: about 160 messages are a piece | Planning, Risk, imports, profile, users | 10, F4 |
| **M11** | Figures below 4.5:1 | System | Text colour not chosen from what is under it | Composition bars, vendor movement, device page, tinted audit rows | 10, F5 |
| **M12** | One delivery is listed once for each run, with the same words | Page | The list shows runs and names deliveries | Network planning | 10, F2 |
| **M13** | **Import again** starts a full import on one click | Page | No question, though cancelling asks | Import | 10, F8 |
| **M14** | A permission changes by clicking its row until the wanted state comes round | Page | Three states on one button | User, direct permissions | 11, S1 |
| **M15** | Late data is told by the colour of a dot | System | The words are in a hover note | Every page | 1 |
| **M16** | **Took** and **Finished** are past the edge of the Imports table | Page | Too many columns for 1440 px | Imports | 8 |
| **M17** | 17 text styles, and 28% of all pieces of text at 11 px | System | Sizes chosen page by page | Everywhere | 9 |
| **M18** | Persian names that begin with "IMEI" are drawn back to front, and numbers and lists beside Latin words stand in the wrong order | System | The browser works out the direction of an isolated text from its first letter | Risk signals, Security & Risk, and eight pages with lists of Latin words | 10, F9 |
| **L1** | Two `h1` on Campaign lists; `h3` follows `h1` on the risk lists | Page | | | 11, S4 |
| **L2** | A red message before anything is wrong | Page | The limit is printed and not checked | Operational logs | 10, F6 |
| **L3** | Routes shown as regular expressions | Page | Raw templates from the server | Operational logs, Top sources | 3 |
| **L4** | "12:00 AM" in Latin digits on a Persian page, and "1 day" still marked beside a custom range | Page | The browser's time field | Monitoring period | 4 |
| **L5** | Dates in several spellings | System | Values shown as delivered; axes format for themselves | GSMA dates, chart axes | 10, F7 |
| **L6** | A filter with a placeholder and no label | Page | | Import Center | 11, S6 |
| **L7** | The version of the rules (`f9a02c5e`) is shown to everyone | Page | | Risk signals | 8 |
| **L8** | Two dialogs open on the close button; one has an empty band | Page | | Campaign request, Reset two-step sign-in | 11, S2, S3 |
| **L9** | One `id` is on every page twice | System | The mark is drawn twice | Bar and sidebar | 11, S5 |
| **L10** | Vendor and model are typed from memory | Page | Free text with **Apply** | Network planning | 3 |
| **L11** | "Fixed rule window" says there is a window and not which | System | | Seven risk cards | 7 |
| **L12** | `reka-ui` is installed and unused | System | | `package.json` | 9 |
| **L13** | At the largest text size, "held by feed defects" is 9 px wider than its card in Persian (1440 px) | Page | The badge never takes a second line | Risk signals, Overview | 11, S7 |

## The evidence

Sizes are at 1440 x 900 px in English and light, unless a line says otherwise.

### H1. A chart with the wrong figures

The laptop's delivery of 31 October has four published runs. The trend showed about 260 million numbers in "Ready: LTE or 5G" for it,
and the card above the chart says 64,882,939. On the VM, read without changing anything, the delivery of 31 October has five runs and
the one of 28 November three; the six others have one each and are right. `TrendAsync` returns a row for each run and `trendPoints`
(`PlanningPage.vue:102`) adds the rows of one delivery. The eSIM trend uses the same two. No test covers it. The list **Delivery** has
the same cause: it reads "Oct 31" four times (M12).

### H2, M1, M15. Headers

| Page | Content starts | What stands above it |
|---|---:|---|
| Risk lists | 563 px | Bar, title, three lines of description, three chips, warning, tabs, rule, threshold |
| Network planning, Bands | 380 px | Bar, title, three lines of description, four filters, tabs |
| Risk signals | 330 px | Bar, title, description, chips, warning |
| System monitoring | 282 px | Bar, title with tabs, the tab's name again, controls |
| Audit log | 267 px | Bar, title with tabs, the tab's name again, text |
| Dashboards | 245 px | Bar, title, description, definition of a binding, range |
| Devices | 145 px | Bar, title, description |

The bar repeats the title on every page that is not under another. On a page that is, it says "Device" or "User", while the page below it
says which one, in a breadcrumb of its own. The date of the data is in the bar and again in the page on Risk, New models and Data quality.

### H3, M3. Fields and filters

Label to control: 0 px on 15 fields (Audit log 10, Operational logs 5), 4 px on 32, 5.5 on 9, 6 on 4. Lists are 28, 32, 36 and 37 px high,
text fields 26, 33 and 37, and buttons 15 to 37 px in 12 sizes. On Operational logs the one-second check box sits off the line, and
"Newest first" and "25" have no label. Operational logs filter at once, the Audit log has **Apply filters**, Planning **Apply**, and Risk
**Apply** for one field only.

### H4, M16. Tables

| List | Columns | Hidden in English | Hidden in Persian |
|---|---:|---:|---:|
| Risk lists | 15 | 4 columns, 978 px | 6 columns, 1,472 px |
| Imports | - | 2 columns, 168 px | 1 column, 180 px |

**Reasons** is the last column of a risk list. A row is 116 px high (median of 50), because that hidden text wraps. With the analysis open, the
table begins 951 px down: on a screen of 900 no row is visible.

### H5, M5, M6. Explanations

The interface has 4,132 messages and 26,363 words. 665 messages have 12 words or more and 31 have 40 or more. Most are on Network
planning, the Explorer, the Import Center and Devices. Help has four pages: importing, reading the numbers, connecting a system and the API. The
stale-risk warning is printed seven times on Security & Risk, which is right for one card alone and too much for a page. "A binding is …"
is printed on every dashboard, also on the two that count none.

### H6, L11. Dashboards

| Where | Hole | Cards that scroll inside |
|---|---|---:|
| Data Operations | 558 x 840 px under "Flagged and missing days" (900 in Persian) | 3 |
| Security & Risk | 558 x 310 px under "SIMs per handset: distribution" | 3 |
| Support | None | 4, and three of them cut off their own labels by 7 px |
| Main dashboard, and Device population | None | 1 each |
| System inventory, Health monitor, Roles, Appearance | 560 x 535, 498 x 125, 293 x 215 (at 1280), 368 x 306 px | - |

On Security & Risk, the first card shows 81 px of its table and hides 295. Beside the holes there is space left inside cards: 726 of 1,145 px on
Planning's lifecycle, 959 of 1,382 on an import's "File", 198 of 380 in two risk cards. At 1920 px the holes remain. `rowHeights`
(`features/dashboard/composables/layout.ts:234`) evens out only the 11 types that take the height of their content.

### H7, M11. Accessibility, against WCAG 2.2 AA

| Rule | Found |
|---|---|
| 2.5.8 Target size, 24 px | 706 smaller: Planning's bands 115, risk lists 114, Device images 96, Audit log 77, API reference 54, New models 49 |
| 1.4.11 Edge of a control, 3:1 | 1.29:1 light, 1.26:1 dark |
| 1.4.3 Text, 4.5:1 | Light: 13 figures on the dashboard (3.0 to 4.3), 2 on a device page. Dark: 3 percentages on composition bars (2.0 to 2.6), and 16 texts just under 4.5 on the audit log's red rows |
| 1.4.1 Not by colour alone | Late data (M15) |
| 1.4.13 and 2.1.1 Hover notes | 225 `title=` (M5) |
| 1.3.1 Headings | L1 |
| 4.1.2 Names | One field without a label (L6). Every other control has a name |

Targets inside running text are not counted, as the rule allows. A target between 16 and 24 px with enough free space around it also passes
the rule, so 706 is the number to look at and not the number of failures.

### M8. Pages that jump

Layout shift while loading; under 0.1 is good. The four templates 0.26 to 0.27, Device images 0.23, Data quality 0.14, Risk and Audit log 0.12.
On Data quality "Day by day" moves down 341 px when the part above it arrives.

### M9, M10, M18, L4, L5. Persian and text

English left on Persian pages: role names and descriptions, "Active" and "Superseded" on imports, an import's messages and file log,
administrators' alerts, evidence lines of device images, "An error occurred while processing your request.", lifecycle outcomes, "IoT / M2M"
and satellite values, the heading "Device type" (`RiskListView.vue:308`), and the stale-risk warning. The API reads the page's language in
two places only, both of them downloads.

Glued words, seen on the page: "901 changes of handsetfrom 2026-01", "30 days.Window", "14 days agoby …", "12:30from …". Of the 1,501
messages of single pages, about 160 begin with punctuation or stop in the middle of a sentence and are joined in the page. This is also what makes
them hard to translate: `is` and `are` became the same Persian word, "توسط", which means "by".

Order on Persian pages: on Risk signals three of the eight rule cards show their name from the wrong end, as in "…, 30 daysIMEI", because
`Card.vue` isolates the title and the browser takes its direction from the first letter. Once that is corrected, the same cards cut off
"30 days" and "7 days", the only words in which two of them differ. "IMEI, 30 days" puts the number on the wrong side of IMEI on Risk
signals, its lists, its rules and the Security & Risk template. Lists of Latin words, such as "IMSI, ICCID", read in reverse on Explorer,
Network planning, Imports, User, Role and three pages of Help.

### Dialogs

14 of 31 were opened. Labels sit 4 or 5.5 px above fields of 33 px, the order of buttons never changes, and nothing overflows. New role is
the longest: 769 words, in a dialog that scrolls. Findings: M14, L8.

## Added later

Found after the audit, in the reviews of what was built from it. The tables above stay as they were measured.

| # | Issue | Kind | Root cause | Where | Answer |
|---|---|---|---|---|---|
| **H8** | The eSIM trend shows a rise that did not happen | Page | Its points were counted by two rules, and nothing says so | Network planning: eSIM | 10, F10 |
| **M19** | The whole page jumps sideways when its scrollbar arrives: 10 px in Persian, 5 px in English on wide windows | System | The scrollbar takes its room only when the content is longer than the window | 33 of the 44 pages in Persian at 1440 px, 26 in English at 1920 px, none in English at 1440 px | 10, F11 |
| **L14** | The second line of a legend stands on the axis's top label | Page | 30 px are kept above the plot, room for one line | Network planning: both charts of 2G/3G sunset, in Persian at 1280 and 1440 px | 10, F12 |

**H8**, found 2026-12-14 in the review of W1. Since ADR-020 a row with no handset decides nothing about a number. The laptop's delivery of
31 October was counted before and after that rule: "No eSIM-capable handset" went from 55,259,286 to 59,370,635 numbers, and "Not stated" lost
as many. The deliveries before it were counted by the older rule and cannot be counted again. On the VM the chart therefore goes from 56.2
million on 10 September to 59.4 on 31 October, where one rule gives a fall to 55.3. The classes of 2G/3G sunset move by less than 0.1 million,
so that chart reads correctly.

Two things were added while its prototype was drawn. **An older delivery chosen from the list has the same fault as the chart**: on 2G/3G sunset
and eSIM its figures follow the older rule, and nothing says so. The other four tabs count by the model or by the handset, which the rule does
not touch. And of the 73,998 numbers that came into "Exposed", 66,216 had been in no class: the page leaves out a number whose handset it
cannot tell.

**M19**, found the same day. The audit measured movement in English at 1440 px only. Measured again on the 44 pages with real scrollbars
and each answer of the API held back 600 ms:

| Pages with a layout shift over 0.1 | English, 1440 | English, 1920 | Persian, 1440 | Persian, 1920 |
|---|---:|---:|---:|---:|
| Today | 6 | 14 | 15 | 11 |
| With the scrollbar's room kept, tried in the browser | - | 1 | 2 | 1 |

A Persian page is held at the right edge of the window. When its content grows longer than the window, the scrollbar takes 10 px and
everything moves by as much, the sidebar included. Going from one long page to another moves it there and back, because the new page is
short while it loads. On wide windows the content is centred and moves 5 px in both languages. Chrome counts up to 1.0 for it, because the whole page moves. With the room kept nothing moves sideways in
either language at 1440 and 1920 px. What is left over 0.1 is Data quality (0.16 to 0.33) and, in Persian at 1440 px, Device images (0.25):
the empty places of M8.

**L14**, found the same day. A chart is a canvas, and `measure-page.js` cannot see its words. `chart-words.js`, beside it, notes each word as
the chart draws it. Of all charts on the 44 pages, at 1440 and 1920 px, only these two draw words over words. The legends of the eSIM charts take two lines too, and
end where the plot begins. The same legends have two more faults in Persian, found with the prototype of F10. A legend of two lines begins with its
last class. And ECharts breaks a line that would have fitted: with the mark on the right of its word it counts the first entry as wide as the
last, which made a line of 522.6 px count as 534 where 529 were free.

## Page by page

First content in px from the top; targets under 24 px; text under 4.5:1 in light and in dark; boxes that scroll inside; holes; layout shift.

| Page | First content | Page height | Targets | Text, light | Text, dark | Scrolls | Holes | Shift |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Sign in |  | 900 | 1 |  |  |  |  |  |
| Recover an account |  | 900 | 1 |  |  |  |  |  |
| Dashboard | 245 | 3,159 | 26 | 13 | 3 | 1 |  |  |
| Template: Data Operations | 245 | 2,909 | 13 |  |  | 3 | 1 | 0.26 |
| Template: Device population | 245 | 3,159 | 26 | 13 | 3 | 1 |  | 0.26 |
| Template: Security & Risk | 245 | 3,129 | 2 |  |  | 3 | 1 | 0.26 |
| Template: Support | 245 | 1,709 | 17 |  |  | 4 |  | 0.27 |
| Devices | 145 | 2,730 | 6 |  |  |  |  | 0.05 |
| New models | 187 | 2,581 | 49 |  |  |  |  | 0.08 |
| Device | 112 | 1,740 | 2 | 2 |  |  |  |  |
| Explorer, simple | 145 | 900 |  |  |  |  |  |  |
| Explorer, advanced | 209 | 900 | 11 |  |  |  |  |  |
| Planning: 2G/3G sunset | 304 | 4,460 | 3 |  |  |  |  | 0.03 |
| Planning: Bands and 5G | 380 | 2,891 | 115 |  |  | 2 |  | 0.03 |
| Planning: eSIM | 304 | 2,811 | 1 |  |  |  |  | 0.02 |
| Planning: Lifecycle | 304 | 3,587 | 1 |  |  |  |  | 0.04 |
| Planning: IoT fleet | 304 | 2,575 | 1 |  |  |  |  |  |
| Planning: Satellite | 304 | 1,416 | 1 |  |  |  |  | 0.02 |
| Risk signals: Overview | 330 | 1,152 | 8 |  |  |  |  | 0.12 |
| Risk signals: Shared IMEIs | 563 | 6,921 | 114 |  |  | 2 |  | 0.12 |
| Risk signals: Rules | 330 | 911 |  |  |  |  |  | 0.12 |
| Imports | 145 | 1,771 | 25 |  |  | 1 |  |  |
| An import | 181 | 1,684 | 10 |  |  |  |  |  |
| Data quality | 163 | 2,074 | 3 |  |  | 1 |  | 0.14 |
| Monitoring: Health monitor | 190 | 996 | 2 |  |  |  | 1 |  |
| Monitoring: Performance analytics | 190 | 900 |  |  |  |  |  |  |
| Monitoring: Operational logs | 226 | 1,617 | 25 |  |  |  |  | 0.07 |
| Monitoring: Audit log | 267 | 2,539 | 77 |  | 16 |  |  | 0.12 |
| Monitoring: System inventory | 282 | 1,698 |  |  |  |  | 1 |  |
| Profile | 145 | 1,091 |  |  |  |  |  | 0.06 |
| Settings: Appearance | 141 | 1,132 | 1 |  |  |  | 2 |  |
| Settings: Users | 141 | 900 | 6 |  |  |  |  | 0.03 |
| A user | 177 | 3,517 | 1 |  |  |  |  |  |
| Settings: Roles | 141 | 900 |  |  |  |  | 1 |  |
| Permission matrix | 177 | 2,057 | 6 |  |  |  |  |  |
| A role | 177 | 2,666 | 2 |  |  |  |  |  |
| Settings: Security | 141 | 2,586 |  |  |  |  |  | 0.07 |
| Settings: Campaign lists | 192 | 900 |  |  |  |  |  |  |
| Settings: API clients | 141 | 900 |  |  |  |  |  |  |
| Settings: Device images | 279 | 8,837 | 96 |  |  |  |  | 0.23 |
| Help: Importing files | 474 | 1,331 |  |  |  |  |  |  |
| Help: Reading the numbers |  | 900 |  |  |  |  |  |  |
| Help: Connecting a system | 459 | 900 |  |  |  |  |  |  |
| Help: API reference | 235 | 7,266 | 54 |  |  |  |  |  |

706 targets in all, on 32 pages. An empty cell is zero, and a shift under 0.02 is left out.

## The audit again (W11)

**Audited** 2026-12-20: the branch that ends the first round (`feature/ui-w10-help-center`, on `main` at `2289ffd`, where W1b
to W9b are merged), on the laptop's real data, read only. The same scripts on the same 44 pages, widths, languages and themes
as above; the dialogs were opened again in both languages. The figures of the first audit stand as they were measured; this
section puts the new ones beside them.

**In short.**

1. **No page moves while it loads.** No page reaches a layout shift of 0.1, in either language or theme, at 1280, 1440 or
   1920 px. Before, 10 of the 44 did at 1440. Measured the M19 way, every answer held back 600 ms, the eleven pages that
   moved most stay under 0.08.
2. **The work starts higher.** Content begins 76 to 248 px down a screen of 900, against 112 to 563. It begins higher on 39
   pages and lower on two, Imports and Security, where a line of worker state and the audit trail's notice stand between
   the page header and the content.
3. **Small targets went from 706 to 303**, text under 4.5:1 from 28 to none in light and from 22 to none in dark, and boxes
   that scroll inside a page from 18 to 3, none of them new. What is left is written below.
4. **Persian reads in its order.** No text in the wrong order on the 44 pages, no page scrolls sideways, and no id is used
   twice. `chart-words.js` finds no word drawn over another on 2G/3G sunset, eSIM and Satellite, in both languages at 1280
   and 1440, at the normal and the largest text size.
5. **The figures are as before.** Every number on 42 pages was read in the version before W2 (`c62f77f`) and in this one,
   against the same data. They agree; where a page shows fewer or more of them, it is said below why.

**Dialogs.** 15 of 31 opened in each language (14 in the first audit). None has a target under 24 px. Labels sit 6 px above
their fields in English and 7.6 px in Persian, the same in every dialog (4 or 5.5 px before), and Cancel comes before the
action, mirrored in Persian. Focus starts in the first field, or on Cancel where a dialog only confirms (Reset two-step
sign-in, Import again): none opens on its close button now, and none has an empty band (L8). A direct permission is three
choices on its row, From the role, Allow and Deny (M14). Four tall ones scroll inside, as New role did before: New user, New
role, direct permissions and Register a system. The risk page's shared lists were not reached: their tab moved into the page
header, where the script did not look.

| Page | First content | Page height | Targets | Text, light | Text, dark | Scrolls | Holes | Shift |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Sign in | 0 | 900 | 1 → 0 | 0 | 0 | 0 | 0 | 0 |
| Recover an account | 0 | 900 | 1 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Dashboard | 245 → 160 | 3,159 → 2,912 | 26 → 20 | 13 → 0 | 3 → 0 | 1 → 0 | 0 | 0 → 0.05 |
| Template: Data Operations | 245 → 160 | 2,909 → 2,432 | 13 → 12 | 0 | 0 | 3 → 0 | 1 → 0 | 0.26 → 0.03 |
| Template: Device population | 245 → 160 | 3,159 → 2,912 | 26 → 20 | 13 → 0 | 3 → 0 | 1 → 0 | 0 | 0.26 → 0.05 |
| Template: Security & Risk | 245 → 216 | 3,129 → 2,148 | 2 → 1 | 0 | 0 | 3 → 0 | 1 → 0 | 0.26 → 0.05 |
| Template: Support | 245 → 160 | 1,709 → 1,672 | 17 → 10 | 0 | 0 | 4 → 0 | 0 | 0.27 → 0.07 |
| Devices | 145 → 116 | 2,730 → 2,349 | 6 → 0 | 0 | 0 | 0 | 0 | 0.05 → 0.01 |
| New models | 187 → 116 | 2,581 → 3,193 | 49 | 0 | 0 | 0 | 0 | 0.08 → 0.01 |
| Device | 112 → 76 | 1,740 → 1,721 | 2 → 0 | 2 → 0 | 0 | 0 | 0 | 0 → 0.00 |
| Explorer, simple | 145 → 76 | 900 | 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Explorer, advanced | 209 → 116 | 900 | 11 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Planning: 2G/3G sunset | 304 → 116 | 4,460 → 5,611 | 3 → 1 | 0 | 0 | 0 | 0 | 0.03 → 0.04 |
| Planning: Bands and 5G | 380 → 116 | 2,891 → 3,457 | 115 → 1 | 0 | 0 | 2 | 0 | 0.03 → 0.04 |
| Planning: eSIM | 304 → 116 | 2,811 → 5,457 | 1 | 0 | 0 | 0 | 0 | 0.02 → 0.04 |
| Planning: Lifecycle | 304 → 116 | 3,587 → 4,514 | 1 | 0 | 0 | 0 | 0 | 0.04 → 0.05 |
| Planning: IoT fleet | 304 → 116 | 2,575 → 3,179 | 1 | 0 | 0 | 0 | 0 | 0 → 0.03 |
| Planning: Satellite | 304 → 116 | 1,416 → 1,488 | 1 | 0 | 0 | 0 | 0 | 0.02 → 0.04 |
| Risk signals: Overview | 330 → 248 | 1,152 → 1,148 | 8 → 0 | 0 | 0 | 0 | 0 | 0.12 → 0.01 |
| Risk signals: Shared IMEIs | 563 → 192 | 6,921 → 3,000 | 114 → 0 | 0 | 0 | 2 → 0 | 0 | 0.12 → 0.04 |
| Risk signals: Rules | 330 → 192 | 911 → 900 | 0 | 0 | 0 | 0 | 0 | 0.12 → 0.00 |
| Imports | 145 → 187 | 1,771 → 1,767 | 25 → 0 | 0 | 0 | 1 → 0 | 0 | 0 → 0.06 |
| An import | 181 → 115 | 1,684 → 1,625 | 10 → 8 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Data quality | 163 → 122 | 2,074 → 2,030 | 3 → 0 | 0 | 0 | 1 | 0 | 0.14 → 0.02 |
| Monitoring: Health monitor | 190 → 116 | 996 → 923 | 2 | 0 | 0 | 0 | 1 | 0 → 0.00 |
| Monitoring: Performance analytics | 190 → 116 | 900 | 0 | 0 | 0 | 0 | 0 | 0 → 0.03 |
| Monitoring: Operational logs | 226 → 116 | 1,617 → 1,425 | 25 → 0 | 0 | 0 | 0 | 0 | 0.07 → 0.00 |
| Monitoring: Audit log | 267 → 178 | 2,539 → 2,486 | 77 → 0 | 0 | 16 → 0 | 0 | 0 | 0.12 → 0.01 |
| Monitoring: System inventory | 282 → 116 | 1,698 → 1,678 | 0 | 0 | 0 | 0 | 1 | 0 → 0.00 |
| Profile | 145 → 115 | 1,091 → 1,079 | 0 | 0 | 0 | 0 | 0 | 0.06 |
| Settings: Appearance | 141 → 132 | 1,132 → 1,160 | 1 → 0 | 0 | 0 | 0 | 2 | 0 → 0.00 |
| Settings: Users | 141 → 76 | 900 | 6 | 0 | 0 | 0 | 0 | 0.03 |
| A user | 177 → 115 | 3,517 → 3,483 | 1 → 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Settings: Roles | 141 → 76 | 900 | 0 | 0 | 0 | 0 | 1 | 0 → 0.00 |
| Permission matrix | 177 → 76 | 2,057 → 1,990 | 6 → 5 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| A role | 177 → 115 | 2,666 → 2,633 | 2 → 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Settings: Security | 141 → 152 | 2,586 → 2,604 | 0 | 0 | 0 | 0 | 0 | 0.07 → 0 |
| Settings: Campaign lists | 192 → 112 | 900 | 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Settings: API clients | 141 → 76 | 900 | 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Settings: Device images | 279 → 76 | 8,837 → 8,907 | 96 | 0 | 0 | 0 | 0 | 0.23 → 0.02 |
| Help: Importing files | 474 → 76 | 1,331 → 1,949 | 0 | 0 | 0 | 0 | 0 | 0 |
| Help: Reading the numbers | — → 76 | 900 → 1,180 | 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Help: Connecting a system | 459 → 76 | 900 → 1,424 | 0 | 0 | 0 | 0 | 0 | 0 → 0.00 |
| Help: API reference | 235 → 210 | 7,266 → 7,275 | 54 | 0 | 0 | 0 | 0 | 0 → 0.00 |

Measured as above: English in light at 1440 px, with text in dark measured at 1280; old → new. The audit log's own list is
measured with 50 made-up entries, because the review's copy of the API keeps no audit trail of its own.

**Found by this audit and corrected in its package.** Seven pages moved by more than the 0.1 every package allows, each
because a place stood empty while its answer loaded. Each now holds the place at the height of what comes (R43). The worst
run of each:

| Page | Before | After | What came late |
|---|---:|---:|---|
| Data quality | 0.78 | 0.03 | The quality block, 1,320 px, into a box of 160 |
| Audit log | 0.69 | 0.01 | The audit trail's notice above the list, and 50 rows where five were drawn |
| Devices | 0.65 | 0.01 | A page of 40 rows into a box of 320 px, pushing the note under it off the screen |
| Device images | 0.33 | 0.02 | The selection bar and the first row of cards |
| Risk signals: Overview | 0.16 | 0.01 | Each rule's count, level and link, where a line said "Loading" |
| New models | 0.13 | 0.01 | The arrivals chart, 240 px, where a line of 96 said "Loading" |
| Imports | 0.11 | 0.07 | The freshness cards; the notice above them still arrives with its answer |

Three more were corrected: Campaign lists named a list by its class's code, "2G/3G sunset: exposed", which a Persian page
drew back to front, and now uses Planning's words for it; the link from a help article to its page was 17 px high; and a
topic's list of articles scrolled in a box of its own once the Dashboards topic listed its 33 widgets.

**The figures before and after.** The numbers that differ do so for a reason the page shows. Dashboard cards no longer scroll
inside themselves, so a long list shows its first rows and "Show all"; Imports shows a TAC file's sizes behind a click (W9);
Monitoring's figures are live; Planning names its delivery and says how many numbers hold a handset (74,649,412, the
denominator its shares already used). Before W2, two of Data operations' lower cards had not loaded when they were read.

**What the source counts now.** The count after W9b ([`inventory.md`](inventory.md#counted-again-after-w9b)) stands, but for
two lines: `title=` 160 in 75 files (163 in 78) and boxes that can scroll 69 in 60 (69 in 59).

**Not reached.** Each is a row in [`docs/backlog.md`](../backlog.md#interface-what-the-second-audit-left-w11-2026-12-20):
targets still under 24 px, mostly links on names in tables; the two pages that start lower; the three boxes that still
scroll; the legend the keyboard cannot reach; and two charts that say a segment's figures to the pointer only.

**Not covered**, as before: the dialogs that need data of one's own, the first-sign-in and two-step pages, phones, and a real
screen reader.
