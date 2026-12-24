# Proposals and decisions

> **The owner approved proposals 1 to 9 and the corrections F1 to F12 and S1 to S7 on 2026-12-14**, in version A wherever there was a
> choice, **and proposal 10 on 2026-12-23**, as its prototype shows it. This page is the record: what was decided, why, and what it costs. What to build is
> only in [`roadmap.md`](roadmap.md) for the first round, and in [`first-and-second-group.md`](first-and-second-group.md) for proposal 10.

The evidence is in [`audit.md`](audit.md), by the issue numbers used below. The owner decided from the pictures at commit `0630f5a`,
which also holds the versions that were not chosen. Each proposal had been drawn by itself, so the pictures were then made to agree
([`prototypes/`](prototypes/README.md), from commit `ff7e2bf`). How each conflict was settled is in
[section 8 of the roadmap](roadmap.md#8-settled-conflicts).

| # | Proposal | Version chosen | Not chosen | State | Package |
|---|---|---|---|---|---|
| 1 | One page header | A: one header, tabs on a line of their own | B one line, C keep the bar | Approved 2026-12-14 | W5 |
| 2 | One kind of tab | A | - | Approved 2026-12-14 | W5 |
| 3 | Filters and fields | A | - | Approved 2026-12-14 | W7 |
| 4 | One date and period picker | A. **English weeks start on Monday** | The browser's own field | Approved 2026-12-14 | W6 |
| 5 | Explanations on request, and a Help Center | A | - | Approved 2026-12-14 | W4, W10 |
| 6 | A place for New models | A: a tab of Devices | B a button, C a line in the sidebar | Approved 2026-12-14 | W5 |
| 7 | Dashboards without holes | A: cards of one row end together | B cards move up, C one card to a row | Approved 2026-12-14 | W8 |
| 8 | Risk lists that fit | A: a row opens | B a panel beside the list | Approved 2026-12-14 | W9 |
| 9 | Shared parts | A | - | Approved 2026-12-14 | W4, W9b |
| F10 | The eSIM trend's false rise | A: one delivery, counted both ways | B a gap, C the new method only | Approved 2026-12-14 | W1b |
| F1, F2 | Wrong figures on Network planning | Correct them | - | **Built 2026-12-14** | W1 |
| F3 to F9, F11, F12 | The other faults | Correct them | - | Approved 2026-12-14 | W1b, W2, W3, W7 |
| S1 to S7 | Smaller corrections | Make them | - | Approved 2026-12-14 | W2, W5, W7 |
| 10 | Fifteen features: the first and second groups of the feature study | As the prototype shows them | - | Approved 2026-12-23 | One feature |
| 11 | The rest of the feature study, 37 changes | As the prototype shows them | - | **Waiting** | One feature |

**Three earlier decisions change** when their package is built, and stay true until then:

- ADR-034's slim bar with breadcrumbs gives way to the page header (proposal 1, W5).
- ADR-033, Decision 8, the browser's own date field in English, gives way to one picker (proposal 4, W6).
- ADR-016's card heights and the rule that a long list scrolls inside its card give way to rows that end together (proposal 7, W8).

**Not decided, so not to be built:**

- **GSMA's device types on Persian pages** ("Smartphone", "Modem"). They are the catalogue's own values and stay in English.
  Translating the nine or so types would be possible. Maker and model names should stay as they are.
- **Outside skills:** updating Emil Kowalski's and adding `fix-layout-shift`, and adding Cloudflare's security audit
  ([`resources.md`](resources.md)).

**A later proposal** gets its own row in the table and its own section below, with the state *Waiting*. It is not built before the owner
has decided and its row says *Approved*.

---

## 1. One page header

**Issues:** H2, M1, M15, L1.

**What was wrong.** A page wrote its name two or three times above the work: in the bar, in the title and in the tab. The work began 112
to 563 px down the page. Four pages had two breadcrumbs. Missing days changed the colour of a dot, and the words for it waited for a mouse
pointer.

**Why A.** Tabs on a line of their own always have room, whatever else the header says. B is 40 px shorter and fits every page on a quiet
day. While a file uploads, the upload's own line takes the room: at 1440 px Monitoring's last tab loses 32 px at the normal text size and
162 px at the largest, and a reader has to scroll the tabs to reach it. C removes only the lines that repeat the bar, which leaves the name
twice and the work lower on the page.

**What is lost.** The bar as approved on 2026-12-02. The date of the data on pages that count nothing, such as Settings and Help.

## 2. One kind of tab

**Issues:** M2.

**What was wrong.** Monitoring had underlined tabs. Planning, Risk and Explorer used a segmented button for the same job. On Risk the
chosen part had no address, so Back left the page and no link could open a part.

**Why.** Only links give each part an address. Back, a new browser tab and a shared link then work by themselves.

**What is lost.** Nothing is removed. Risk, Planning and Explorer look different.

## 3. Filters and fields

**Issues:** H3, M3, L2, L3, L6, L10.

**What was wrong.** Labels touched their fields on two pages and stood 4 to 6 px above them on others. Lists and fields were written in 28
ways, with six heights from 26 to 37 px. Some filters acted at once and others waited for **Apply**. The edge of a field had a contrast of
1.29:1, and WCAG 2.2 asks for 3:1.

**Why.** The rows are what people came for, and more of them fit on the first screen. The button says how many hidden filters are on, so
nothing filters unseen.

**What is lost.** **Apply** on the Audit log, Network planning and Risk. Rarer filters are one click further away.

## 4. One date and period picker

**Issues:** M4, L4.

**What was wrong.** English opened the browser's calendar and Persian opened ours: two looks and two behaviours. In the Persian one the
list of years covered the days, and the times read "12:00 AM" in Latin digits. With a custom range open, "1 day" still looked chosen.

**Why.** One part is one behaviour to learn and one thing to test. The browser's field has no Jalali calendar and no periods, and its look
cannot be changed.

**What the owner added.** English weeks start on **Monday**, as the weekly figures do. Persian weeks start on Saturday.

**What is lost.** The browser's date field in English.

## 5. Explanations on request, and a Help Center

**Issues:** H5, M5, M6.

**What was wrong.** Pages printed their method above their figures: 665 texts had 12 words or more. Seven modules had no help at all. 225
notes showed only under a mouse pointer, so a keyboard never reached them.

**Why.** The method stays one click away, beside the figure it explains, and the article opens without leaving the page. What a person needs
in order not to misread a figure never leaves the page: the date of the data, "Observed, not proven", *estimated*, units, warnings, and
anything missing.

**What is lost.** Someone new has to open help to read the method that was printed on the page.

## 6. A place for New models

**Issues:** M7.

**What was wrong.** "New models →" was the end of the page's description. 16 links in 14 files stood inside sentences like this.

**Why A.** A tab keeps New models beside the list it belongs to, and shows at every window width. B, a button in the header, looks like an
action but changes the page. C, a line in the sidebar, is hidden while the sidebar is narrow, which is its state below 1440 px.

**What is lost.** Nothing is removed.

## 7. Dashboards without holes

**Issues:** H6, M6, M8, L11. **Touches the inventory:** the dashboard builder. Its functions do not change.

**What was wrong.** A short card beside a tall one left a hole: 558 x 310 px on Security & Risk, 558 x 840 px on Data Operations. Cards with
a fixed height scrolled inside themselves. One page printed the same warning seven times. Cards changed height as they loaded and pushed
the page down.

**Why A.** It keeps the order people read in, across each row, and leaves no holes. B keeps every height and lets the next card move up, as
in a wall of photographs: the order is then read down and not across, and two cards of one subject can part. C gives every card the full
width and is 1,264 px longer than A, as long as the page was.

**What is lost.** Lists start shorter. On a personal dashboard a card may become taller than it was set, to end with its row. Places and
widths stay, and nothing stored is rewritten.

## 8. Risk lists that fit

**Issues:** H4, M16, L7.

**What was wrong.** The table had 15 columns. "Reasons", which says why a row is listed, was past the edge by 978 px in English and 1,472 px
in Persian. A row was 116 px high, because hidden text wrapped.

**Why A.** The reasons open under the row they belong to, two rows can be compared, and the table keeps the full width. B shows the reasons
of one row in a panel of 352 px beside the list. It is quicker for reading one row after another, but the table has less room and two rows
cannot be compared.

**What is lost.** Eight measures have no column of their own on the page, so they cannot be compared down a column there. The export still
has every one.

## 9. Shared parts

**Issues:** H3, H7, M8, M17, L12.

**What was wrong.** Almost every inconsistency of the audit came from a part that did not exist: 47 lists in 12 ways, 58 fields in 16, 81
buttons by hand in 35, tables with 22 paddings ([`inventory.md`](inventory.md)).

**Why.** Corrected page by page, the faults would come back with the next page. With shared parts and a test that counts copies, they do
not.

**What is lost.** Some rows become 2 to 6 px taller.

## 10. Fifteen features of the study, as one

**Evidence:** [the feature study of December 2026](../research/2026-12-feature-study.md). **Design, item by item:**
[`first-and-second-group.md`](first-and-second-group.md). **Prototype:** the product itself with the changes in it, on made-up data
([`prototypes/app`](prototypes/README.md#the-product-itself-as-a-prototype)).

The owner chose the first two groups of the study on 2026-12-22 and asked for one prototype, one approval, one build and one merge. **Approved
on 2026-12-23, all fifteen and the five decisions below, as the prototype shows them.**

**What is wrong.** Some figures count one phone twice, or show a few devices that change their IMEI as the year's largest new model. A
late, short or damaged file tells nobody. And each audience lacks one answer that the data already holds.

| Item | Where | What a person sees |
|---|---|---|
| **IM-13** One phone, two IMEIs | Explorer, Relationships; Planning, Lifecycle; a Help article | How a pair is known, *Known* or *Likely*; about a fifth fewer handset changes |
| **IM-16** The cap on the entry | Risk signals | *Risk signal* and *Anomaly* on one list; one choice, *Show*, in place of the switch |
| **IM-05** Models held by a handful of SIMs | Devices, New models, and its card | They are left out, counted in one line, and shown on request |
| **IM-19** Three more measures of the file | Data quality | One card: rows, SIM changes, handset changes, with the usual range |
| **NF-13** Notification centre | The header of every page; Settings, Notifications | A bell, a panel, and a choice of what to be told |
| **NF-20** A gate before a file enters | Import Center, the import's page | *Held*, the comparison, and *Import it anyway* or *Refuse the file* |
| **NF-01** Swap check, **IM-08** Current handset | Explorer, Details | Two cards above the list of bindings |
| **IM-17** New since the last run | Risk signals, its dashboard card | *New*, *New entries only*, and a count |
| **IM-01** Planning on a dashboard | The card catalogue, a template *Management* | Four cards and a ready page |
| **NF-17** Notes on the time axis | Every chart by day | A line with a flag, its words in the tooltip, and *Notes* in the chart's menu |
| **NF-06** The second SIM | Planning, a tab *Second SIM* | Classes, breakdown, trend, numbers, campaign list |
| **NF-07** Physical phones | Key figures, Second SIM | One more figure, marked estimated |
| **NF-08** Which brands keep their customers | Planning, Lifecycle | One card; a row opens |
| **NF-24** One rule for taking identifiers out | Explorer, Risk signals, Planning, Settings | One dialog with a reason and the day's allowance; one list of every file |

**Decisions the approval includes.**

- **The allowance:** 10,000 rows for each person each day, the most one Explorer export can hold today. A reason every time.
- **Who decides about a held file:** whoever may repeat an import today. Later days wait for the answer.
- **Who writes notes:** Analyst and Administrator, through a new permission, `note.write`. Everyone who sees a chart reads them.
- **iPhone pairs:** shown and marked *Likely*, because about 5 of 100 are two phones.
- **The swap check for other systems:** not now. The owner first names who may ask.

**What is lost.** One more thing in the header of every page. Lifecycle's figures change once, and older deliveries keep the old way of
counting and say so. About 2,000 entries become risk signals where there were none, so somebody has to look at them, and two of them that are
linked can show as a *Suspected pattern*, which ADR-014 always allowed and the cap prevented. Whoever exports
identifiers writes a reason each time. A held file stops the later days until a person decides.

**Earlier decisions that change** when this is built, and stay true until then:

- ADR-014 caps a whole risk list while its window has flagged days. The cap moves to the entry, and a list that is more than a fifth
  longer than in the clean reference month is still held as a whole.
- The risk list's switch between risk and data quality (proposal 8) becomes one choice of four.
- Settings, *Campaign lists* becomes *Identifier exports*. The old address leads to the new one.

**Corrected on the way,** because they stand on the pages above: a page with buttons in its header could stop while it opened, with half of
its cards still loading (`HeaderActions.vue`: it measured the buttons as drawn, and the menu they move into is drawn 3% smaller for its
first 150 ms, so one that fitted there and not in the row went back and forth without end); Lifecycle's *Time to a change* drew no table for anyone who may export; the
TAC on New models broke over two lines at 1440 px; a space was missing in *Day by day* on Data quality; the column title *Numbers* broke
inside the word on Campaign lists; New models showed an empty table when its list could not be loaded, and did not say why; and in Persian a
threshold stood on its unit, a model touched its brand in the list of bindings, the line under a file's name ran in the wrong order, and on
the rules of Risk signals a column title broke inside the word and the checks stood behind English commas, and the numbered steps of Help
showed English numerals.

## 11. The rest of the study, as one

**State: waiting for the owner.** Not built, and not in the product.

**Evidence:** [the feature study of December 2026](../research/2026-12-feature-study.md). **Design, item by item, with what each costs and what
is lost:** [`rest-of-the-study.md`](rest-of-the-study.md). **Prototype:** the product itself with the changes in it, on made-up data
([`prototypes/app`](prototypes/README.md#the-product-itself-as-a-prototype)).

The owner chose the third group of the study on 2026-12-24, and everything else in it that rides along, the way proposal 10 was done: one
prototype, one approval, one build, one merge.

**What is wrong.** The product shows what stands out, and has no place for what somebody did about it. A group of phones is described again
on every page. A campaign list goes out, and nobody can say what it changed. The month is reported by copying figures. And the audit log
says who looked, never at what.

| Where | Items |
|---|---|
| Cases and risk | **NF-02** cases and watches, **NF-03** machine SIMs in phones, **NF-04** a class for each IMEI, **IM-18** how long a list was before |
| Explorer | **IM-09** a pasted list, **IM-12** two side by side, **NF-05** links as a picture, **IM-10** shared queries, **IM-11** more to ask by, **NF-28** official extract |
| Devices | **NF-09** our own tags, **IM-04** filter by ability, **NF-10** segments, two of them side by side, **IM-06** where a model's users came from, **IM-07** vendor names |
| Planning and campaigns | **NF-11** did the campaign work, **IM-15** lists from more views, **IM-14** our bands, **NF-12** eSIMs certainly in use |
| Dashboards and reports | **NF-16** what changed, **NF-15** monthly report, **NF-14** tell me when, **IM-02** text card and goal, **IM-03** earlier versions, the official mark, a wall |
| Data quality and imports | **IM-20** a defect has a life, **NF-22** evidence for the operator, **IM-21** a trend for each category, **IM-22** what a new GSMA version moves |
| Audit and administration | **NF-25** who looked at what, **NF-26** access review, **IM-23** who calls the API, starting sets for a role |
| Everywhere | **NF-19** search from anywhere, **IM-24** what's new |

**Decisions the approval would include.**

- **Confirming a case takes two people.** One proposes, another confirms or sends it back.
- **A machine SIM is listed** after 7 days in a phone, in a series where 90% of the SIMs have only been in machines.
- **An IMEI is shared** with more than 50 SIMs in 30 days. A limit that names more than 10,000 is refused.
- **A tenth of each campaign list is held back** at random, unless whoever asks switches it off. Which number was in which part is deleted
  after 120 days.
- **One more card on the default dashboard:** *What changed*, under the key figures.
- **What the monthly report holds:** the nine parts of the example.
- **An official extract** is issued by administrators only, until the owner names somebody else.
- **The audit log keeps a keyed fingerprint** of each identifier looked up.
- **Access is reviewed** on 1 June and 1 December.
- **Four new permissions:** `case.view` (Analyst, Administrator, Auditor), `case.work` (Analyst, Administrator), `catalogue.manage` and
  `extract.issue` (Administrator).

**What is lost.** Two more items in the sidebar and a search above them. One in ten people on a campaign list is not contacted. Colleagues'
look-ups are looked at. Somebody has to keep the tags, the state of the defects and the lines of *What's new*. Each planning run takes about
40 minutes longer on the laptop's one thread.

**Corrected on the way:** small faults of today that stand on these pages ([the list](rest-of-the-study.md#corrected-on-the-way)).

**Not in it:** NF-18, NF-23 and NF-27 wait for something outside the product, NF-21 is off, and e-mail waits for the relay
([the list](rest-of-the-study.md#what-cannot-be-built-now)).

---

## Faults

Wrong whatever was decided above.

| Fault | Where | Correction | Package |
|---|---|---|---|
| **F1. The planning trend added up every run of one delivery.** A delivery published four times showed four times its numbers | `ClickHousePlanningReader.TrendAsync` | The newest published run of each delivery | W1, built |
| **F2. One delivery was listed once for each run**, with the same words | The Delivery list on Network planning | One entry for each delivery | W1, built |
| **F3. English on Persian pages** | Role names, import messages, file logs, alerts, image evidence, some error texts, the stale risk warning, lifecycle outcomes, some capability values | A code and its values beside the text, and the sentence from the page's messages | W3 |
| **F4. Words that run together**, and sentences put together from pieces | `screens.*`: about 160 messages stop in the middle of a sentence or start with punctuation | One whole message for each sentence | W3 |
| **F5. Figures that are hard to read** | Percentages on composition bars (2.0:1 in dark), vendor movement figures (3.2:1), two texts on a device page | The colour of the text follows the ground under it | W2 |
| **F6. A red message before anything is wrong** | The limit of 10,000 rows on Operational logs | Quiet text first (W2), then inside the Export panel | W2, W7 |
| **F7. Dates in several spellings** | GSMA's dates as delivered (`29-Aug-2023`, `29-AUG-2023`), ISO dates on chart axes | The shared formatter everywhere | W2 |
| **F8. "Import again" starts a full import on one click** | The page of an import. Cancelling one does ask | Ask first, and say what it will do and how long the last one took | W2 |
| **F9. Persian text in the wrong order beside Latin words** | Three rule names on Risk signals begin at the wrong end, "IMEI، ۳۰ روز" shows 30 on the wrong side, and lists such as "IMSI، ICCID" read in reverse on 8 of the 44 pages | One rule where the Persian messages are loaded | W2 |
| **F10. The eSIM trend joins points counted by two methods** | Network planning, eSIM and 2G/3G sunset | Version A, below | W1b |
| **F11. Pages jump sideways when their scrollbar arrives** | 10 px on Persian pages, 5 px on wide English ones, on 33 of the 44 pages in Persian | Keep the room on every page. Tried: Devices goes from a layout shift of 1.00 to 0.05 | W2 |
| **F12. A legend of two lines stands on its chart** | 2G/3G sunset in Persian, at 1280 and 1440 px | The plot begins under the legend | W1b |

### F10. A rise that did not happen

**Issues:** H8, and L14 (F12).

**The facts.** Since 2026-11-06 a row that names no handset decides nothing about a number (ADR-020). Both machines had counted the
delivery of 31 October before the change, and counted it again after it. On the laptop, two runs twelve hours apart:

| Numbers, 31 October | Older method | New method | Difference |
|---|---:|---:|---:|
| eSIM: an eSIM-capable handset | 6,459,035 | 6,459,035 | 0 |
| eSIM: no eSIM-capable handset | 55,259,286 | 59,370,635 | +4,111,349 |
| eSIM: not stated | 12,864,877 | 8,819,744 | -4,045,133 |
| Sunset: ready, both classes | 64,898,130 | 64,898,130 | 0 |
| Sunset: exposed | 9,625,291 | 9,699,289 | +73,998 |
| Sunset: not assessable | 59,777 | 51,995 | -7,782 |
| In no class: the page shows them nowhere | 388,494 | 322,278 | -66,216 |

So the step in the chart is the counting. On the VM the same class reads 56.2 million on 10 September, 55.3 on 31 October by the older
method and 59.4 by the new one, and 60.1 on 28 November: the network fell, and then rose a little. An older delivery chosen from the list
has the same fault: its figures on these two tabs follow the older method, and nothing says so.

Bands and 5G, Lifecycle, IoT fleet and Satellite count by the model or by the handset, which the method does not touch. On the laptop all
115 figures of Bands and 5G are the same in both runs.

**Why A.** It shows what the network did and how much of the step is the counting. It needs no estimate, because one delivery was counted by
both methods. B draws no point twice: the lines stop before the change and start again after it. It says nothing about the size of the
step, hides the fall, and breaks the eSIM-capable line, which did not change. C leaves the older deliveries out. It is the simplest, loses
six of the eight deliveries on the VM, and begins with a single point. The air quality agency of the San Francisco Bay Area also [draws a
change of method as a visible break](https://baaqmd.github.io/charting-annual-data/11-discontinuities.html) in its yearly series.

**Never proposed.** Raising the older points by the size of the step would show figures that nobody counted. Counting the older deliveries
again is not possible, because their state is not kept.

**What is lost.** A single line from end to end. Two or three lines of text under the chart, for as long as it shows older deliveries.

## Smaller corrections

| | What was wrong | Package |
|---|---|---|
| **S1** | **Permission overrides** change by clicking a row until the wanted state comes round | W2 |
| **S2** | Two dialogs open with the focus on the close button: Request a campaign list, and Reset two-step sign-in. `16-ui-design-system.md` says never | W2 |
| **S3** | Reset two-step sign-in shows an empty white band. Cancel has an edge in some dialogs and none in others | W2 |
| **S4** | Campaign lists has two `h1` titles, and the risk lists go from `h1` to `h3` | W5 |
| **S5** | Every page repeats one `id` (`qs-cut-28`), because the mark is drawn twice | W2 |
| **S6** | The Import Center's file filter has a placeholder and no label | W7 |
| **S7** | At the largest text size, the Risk overview's badge "held by feed defects" is wider than its card in Persian | W2 |
