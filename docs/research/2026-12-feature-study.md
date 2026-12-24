# Feature study: what to add, and what to improve

**Date:** 2026-12-22, on the data through 2026-10-31 (268 daily files).
**Status:** the owner chose the first and second groups of section 6 on 2026-12-22, as one feature
(`docs/design/first-and-second-group.md`), and the third with everything else on 2026-12-24 (`docs/design/rest-of-the-study.md`, which
**waits for the yes on its prototype**). Approving an item approves its direction; a visible change still gets its prototype and a yes
(`docs/architecture/21-design-governance.md`).
**Follows:** `2026-10-feature-research.md`. Section 5 says what became of each of its items.
**Method:** every module read in the code and the documents; read-only measurements on the laptop's data; and
comparable platforms read at their own documentation (Sources). No product code was changed.

**NF** is a new feature, **IM** an improvement to something that exists. **Sizes** compare the work, they are not
measured. **S**: one page part, or one query. **M**: a new page or table with its tests. **L**: several of them.

> **Decided and corrected on 2026-12-22, after the study**
>
> - **The first two groups are chosen**, fifteen items: one prototype, one approval, one build, one merge.
> - **A new full dump (NF-21) is off for now.** The owner can ask the operator for no further dump at present, only the one of
>   January exists.
> - **The live data is on the department's server.** This study measured the laptop's copy, which the owner no longer updates and which
>   ends on 31 October. The server held 298 files on that day, through 30 November. So "52 days old, and nobody had been told" describes
>   the copy, not the product in use. That no message is sent about a late or damaged file stands.
> - **IM-13 was tested further** (`docs/discovery/08-two-imeis-one-phone.md`). About one in five of the changes in Lifecycle is not a
>   change, not one in ten: once a phone's two stays are joined, ends that never happened go too. And two IMEIs of one iPhone model on
>   one number are one phone only when both are in **one TAC**; in two TACs they are nearly always two phones.
>
> The sentences below that this changes are marked SUPERSEDED and kept.

---

## 1. In short

The product is strong at describing the estate and careful about what it claims. The study found three gaps that matter
more than any missing chart:

1. **Some figures we already show are wrong, and can be put right with the data we hold.** Of the handsets with two IMEIs,
   the product can pair 42%, and only 18% of the Samsungs. About 2.2 million "handset changes" in Lifecycle, one in ten
   (SUPERSEDED: about one in five), are one phone showing its other IMEI (section 2.1).
2. **Nobody is told when something goes wrong.** A late, short or damaged file changes the pages and sends no message.
   Seven kinds of notice exist, all about security and backups (section 2.7).
3. **The fraud pages list, but nothing follows.** Every windowed list is held at *Anomaly*, although nothing was set
   aside in the evidence of 86% to 96% of what it lists; and there is nowhere to write down a decision (section 2.4).

**The order I recommend** (section 6 has the whole list):

| Group | What it holds |
|---|---|
| **First: right figures, no silent failure** | The pairs of IMEIs (IM-13), the risk cap (IM-16), false "models" (IM-05), three more watched measures (IM-19), a notification centre (NF-13), a gate for bad files (NF-20) |
| **Second: one new thing for each audience** | Swap check for fraud (NF-01), Planning on the dashboards (IM-01), the other SIM slot for marketing (NF-06), one rule for taking numbers out (NF-24) |
| **Third: the larger pieces** | Cases (NF-02) and what feeds them, the operator's own tags on models (NF-09), lists and sharing in Explorer |

All of it uses data we already hold. **If only one thing is built, build IM-13**: it corrects what is on the screen now
and opens two new insights.

(SUPERSEDED: not possible for now.) One request to the operator is worth more than most features: **a new full dump** (NF-21). At least 31% of the bindings
we call active can no longer be true, and only a fresh dump can say which.

---

## 2. What the data showed

Samples and limits are in section 9.

### 2.1 One phone, two IMEIs: the product recognises fewer than half

A dual-SIM phone has two IMEIs. Models with two IMEIs carry 65.2 million of the 81.9 million handsets (est.) we count.
Two rules recognise a pair today: the next serial number in the same TAC, and the same serial number in the TAC 100
higher. Most phones follow neither.

**The rule can be learned, model by model**, from numbers that have shown both IMEIs. 2,000,000 consecutive numbers
were enough, in two queries of six seconds each:

| How the two IMEIs relate | Handsets (est.) | Known today |
|---|---:|---|
| Next serial number, same TAC: Xiaomi, Redmi, POCO, some Nokia | 22.0 million (34%) | Yes |
| Same serial number, TAC 100 higher: older Samsung | 5.6 million (9%) | Yes |
| **Same serial number, another TAC: newer Samsung** | **25.3 million (39%)** | No |
| **A fixed step inside the TAC (50,000, 100,000, 4,001 …): most Nokia and Huawei** | **5.0 million (8%)** | No |
| No pattern: iPhone | 5.5 million (8%) | No |
| Too few seen to say | 1.8 million (3%) | No |

So **42% are recognised today and 89% could be**; for Samsung, 18% and 99%. The pairs of TACs are safe to use: 1,416 were
found, every TAC has exactly one partner, and where GSMA lists them both always belong to one model.

**What it corrects.** Lifecycle sets a phone's second IMEI aside only when it knows the pair. The others are counted as a
change of handset, and as a replacement:

| Handset changes, January to October | Shown now | Without one phone's other IMEI |
|---|---:|---:|
| To a newer model | 10,587,735 (49.0%) | 10,587,735 (54.7%) |
| To an older model | 7,903,960 (36.6%) | 7,903,960 (40.8%) |
| **The same model again** | **2,899,286 (13.4%)** | **657,749 (3.4%)** |
| Neither, or not stated | 202,920 (0.9%) | 202,905 (1.0%) |
| **All** | **21,593,901** | **19,352,349** |

Are they really one phone? Two checks say so:

- **Two TACs.** 47,508 numbers had a handset on both TACs of a pair the product does not know. On 99.1% of them the serial
  number was the same.
- **One TAC.** iPhones give a clean control. On models with one IMEI, 67 numbers in 10,000 show a second iPhone of the
  same model. On models with two, 1,668 do. So 96% of those are the phone's other IMEI.

### 2.2 The other SIM slot

With the pairs known, a phone can be read as a phone. On six Redmi and POCO models and the twelve largest pairs of the
Galaxy A34 and A55:

- **At least three of four dual-SIM phones hold our SIM in one slot only.** Both slots are used on 16% to 25% of them. In
  the others, the second slot is empty or holds another operator's SIM; the data cannot say which.
- **"Handsets" counts IMEIs, so it counts these phones 1.16 to 1.25 times.** If all two-IMEI models behave alike, the
  81.9 million handsets are roughly 69 to 73 million phones. That last step is an estimate, not a measurement. (Counted over the whole network on
  2026-12-23, once this was built: 82.1 million handsets are 72.3 million phones, and 20% of the phones of models with a sure rule use both slots.)

Opensignal's November 2026 report on the Philippines gives the reason to care: customers there added a second SIM 3.8
times for each time they switched operator.

### 2.3 What "active" still holds

*Active* means the operator's file has not removed the binding. When a SIM moves, the old binding is most often removed a
day later (`19-network-planning.md`). Where that removal never comes, both stay active.

- There are 110,459,865 active bindings on 76,282,821 SIMs. A SIM is in one handset at a time, so **at least 34 million
  bindings (31%) are leftovers**.
- In a sample of 206,000 SIMs, 82.3% have one active handset, and for another 14.2% one is clearly the newest. So **a
  current handset can be named for 96.5% of SIMs**. Today Explorer lists them all and names none.
- 32% of the sampled bindings have not been mentioned since the January dump. The file reports changes only, so this can
  be a loyal customer or a silent one. **Only a fresh dump can tell them apart.**

### 2.4 Risk signals can speak again

Every rule with a time window is capped at *Anomaly* until corrected files arrive, because defects that slip past the
screens would be listed as behaviour (ADR-014). In early October they were. The shifted IMEIs ended on 20 October, and the
lists have come back:

| Rule | Clean reference month | Early October | Now | Of these, nothing set aside |
|---|---:|---:|---:|---:|
| HighDeviceCount30 | 493 | 423 | 394 | 371 (94%) |
| Randomisation20 | 486 | 546 | 264 | 246 (93%) |
| RapidDeviceChange7 | 488 | 616 | 508 | 486 (96%) |
| SharedImeiSims30 | 500 | 581 | 514 | 443 (86%) |
| SharedImeiNumbers30 | 500 | 579 | 514 | 443 (86%) |
| RepeatedSimChange7 | 49 | 1,556 | 103 | still twice the reference: keep the cap |

None of the first five is even 5% longer than in the clean month. The shifted IMEIs also hid some handsets. That
can make a list miss a SIM, never add one.

### 2.5 Swaps, tenure and reuse

On 242,760 numbers, from the January dump to 31 October:

| The number has had | Share | What can be answered |
|---|---:|---|
| One SIM, there since January | 77.2% | Held for at least nine months |
| One SIM, first seen on a known day | 9.8% | Held since that day |
| Two SIMs | 10.6% | See below |
| Three or more | 2.4% | A history to read |

For the numbers with two SIMs, the second came within a day of the first one's removal for 45.8%: a swap with an exact
day. For 15.0% there were 30 days or more of silence between the two, which is what a number given to a new customer
looks like. For 26.9% the first SIM was never removed, so nothing can be said.

### 2.6 SIMs that move between machines and phones

An IoT SIM found in a phone is the classic misuse of a machine tariff. Of 51,418 SIMs that began in a machine, 2,152 were
later seen in a phone, and **1,389 (2.7%) stayed at least seven days or are still there**. The minimum stay is what makes
the list usable. The opposite direction shows the noise without it: 19% of the SIMs that began in a phone were later seen
on a machine's IMEI, and 70% of those sightings were gone within a day.

### 2.7 The daily file: late, short, and nobody told

- **Late.** (SUPERSEDED: this is the laptop's copy.) The newest day in the data is 31 October, 52 days before this study. The freshness card says so to whoever
  opens it. Eleven days between January and October never came.
- **Damaged.** A simple rule - today against the middle value of the last 28 files - would have raised its hand on the
  first day of the defects of 25 August and 15 September, and one day into that of 27 July, with about one false alarm a
  month after its first weeks. The four checks we have mark the same days. **What is missing is not detection, it is
  telling someone.**
- **Short.** The smallest of 240 files was 61% of the middle value of the 28 before it. A gate that holds any file under
  half would have stopped none of them, and would stop a cut-off file.

### 2.8 Which brands keep their customers

The changes are already stored. The page lists the largest moves, but not who keeps and who loses. Among people who
changed to **another model**:

| Brand left | Changes | Stayed with the brand | Net gain or loss |
|---|---:|---:|---:|
| Samsung | 6,641,440 | 42.6% | -240,621 |
| Xiaomi, Redmi, POCO | 3,416,155 | 32.5% | **+409,791** |
| Nokia | 2,809,974 | 22.2% | **-425,038** |
| Apple | 1,498,924 | 40.2% | +27,728 |
| Huawei, Honor | 978,445 | 8.8% | -134,964 |

"The same model again" is left out here, because most of it is not a change (2.1). Counting it, Samsung would seem to keep
52.5%.

### 2.9 Three smaller findings

- **The largest new "model" is not one.** By handsets, the largest arrival since February is a dongle first seen on 15
  August: 79,303 handsets on 23 SIMs. Twelve such models hold 120,750 handsets on 152 SIMs. They look
  like a few devices that keep changing their IMEI, not a population.
- **The capability shares hardly move.** The 5G share of handsets whose model states it went from 19.20% to 19.14% in four
  and a half months. A straight line drawn 30 days ahead was worse than "no change" in 9 of 12 series.
- **Leftovers change the totals, not the shares.** Counting only the newest binding of each SIM moves Samsung from 45.6%
  to 46.3% and every other brand by less.

---

## 3. New features

"Elsewhere" names the platform the idea comes from. The October number is given where the item was proposed then.

### 3.1 Fraud, security and compliance

| # | Feature | Elsewhere | What our data says | Needs | Size |
|---|---|---|---|---|---|
| **NF-01** | **Swap, tenure and reuse check.** One number in; out come the last SIM change, the last handset change, how long the pair has held, and whether the number may have changed hands. A page first, then a route in the shape of the open telecom standard. Callers outside get an age band ("changed in the last 7 days"), not a date. (F1) | CAMARA: SIM Swap, Device Swap, Tenure, Number Recycling. Twilio Lookup. The FCC's reassigned-numbers database | 2.5: an answer for 97% of numbers, exact to the day, never to the hour | Your decision: who may call it | M |
| **NF-02** | **Cases and a watchlist.** Open a case from a risk list, a search or a data defect. It has an owner, a status (open, in progress, confirmed, dismissed), notes and an outcome. A watched number reports when it changes. (F5) | Linkurious | The level *Confirmed fraud* exists and nothing in the product can set it. Without outcomes no rule can be judged | - | L |
| **NF-03** | **Machine SIM in a phone.** IoT SIMs that settled in a phone, as a list and a trend. PI reports it; another system acts | Soracom, emnify and 1NCE lock a SIM to its device. CAMARA has an API for it | 2.6: about 2.7% of machine SIMs, with a seven-day minimum | Your decision on the minimum stay | M |
| **NF-04** | **Compliance class of each IMEI, for information.** Known to GSMA, well formed, unique; stolen and registered when those lists exist. Each class gives its reason, and one that matches too many IMEIs is refused rather than published. (F2) | DIRBS, the open-source registry: grace periods, informational rules, a ceiling on matches | A regulator's limit does not fit us: more than 5 SIMs in 30 days matches about 1.02 million IMEIs | Your decision on the limits | M |
| **NF-05** | **Links several steps out.** From a SIM to its handsets to their other SIMs, as one picture. (F6) | Linkurious | Explorer shows one step and re-centres on a click | After NF-02 | M |

### 3.2 Planning and marketing

| # | Feature | Elsewhere | What our data says | Needs | Size |
|---|---|---|---|---|---|
| **NF-06** | **The other SIM slot.** Dual-SIM phones that hold our SIM in one slot only, by brand, model and age, with an approved list behind it. (October's N6) | Opensignal's second-SIM report | 2.2: at least three of four | IM-13 | M |
| **NF-07** | **Physical phones**, beside *Handsets* and marked estimated | - | 2.2: 1.16 to 1.25 IMEIs a phone. iPhones stay an estimate | IM-13 | S |
| **NF-08** | **Brand retention and flow.** Who keeps its customers, who gains from whom, month by month | - | 2.8: already stored, and right today if "the same model again" is left out | - | S |
| **NF-09** | **The operator's own tags on models.** A short list a person keeps: VoLTE works, tracker, payment terminal, sold by us, test device. Every view can filter by it | GSMA Device Map adds properties to a TAC | GSMA's catalogue cannot name a VoLTE phone or a tracker; both have waited in the backlog for a list like this | Someone to keep the list | M |
| **NF-10** | **Saved segments.** Describe a group once - 4G phones older than four years, say - and use it on dashboards, in Planning and for a campaign list | - | Campaign lists can be drawn from two of Planning's views only | After IM-01 | L |
| **NF-11** | **Did the campaign work?** Hold back a small random part of an approved list, then compare the two groups after 30 and 90 days: changed handset, moved to eSIM. With it, a do-not-contact list | - | The history holds the outcome; nothing reads it | Your decision to hold a part back | M |
| **NF-12** | **eSIMs certainly in use.** On a phone with no SIM slot, every active SIM is an eSIM | Phones sold without a slot: the iPhone Air everywhere, the iPhone 17 and 18 Pro in the Gulf states, the US, Japan and others | 2,867 SIMs on such phones: a floor, not the total | - | S |

### 3.3 Alerts, reports and reading the data

| # | Feature | Elsewhere | What our data says | Needs | Size |
|---|---|---|---|---|---|
| **NF-13** | **Notification centre.** A bell in the page header: file late or missing, import failed, day flagged, risk or planning run finished, a list waiting for your approval, backup overdue. Each person chooses. It works inside the product now; e-mail joins when the mail relay exists. (D2, X1) | Metabase, Soda | 2.7: a late, short or damaged file changes the pages and tells nobody | - | M |
| **NF-14** | **Tell me when.** A limit on any figure: above, below, or passing a goal | Metabase alerts | - | After NF-13 | S |
| **NF-15** | **Monthly report.** After the month's last file: one PDF and its CSVs, in Persian and English. Downloaded in the product now, by e-mail later. (X1) | DIRBS monthly reports, Metabase subscriptions | - | Your choice of pages | M |
| **NF-16** | **What changed, in sentences.** After each file: the few largest movements and what drove them, with a link to each. (October's "since my last visit") | Tableau Pulse, Metabase X-rays | - | - | M |
| **NF-17** | **Notes on the time axis.** A person marks a day ("campaign began"); the system marks a new GSMA version and a change in how a figure is counted. (X2) | Metabase events, Superset annotations | The stored eSIM share jumps 0.67 points at the file of 10 October. Our own definition had changed; nothing beside the series says so | - | S |
| **NF-18** | **Questions in plain words**, Persian or English, turned into an Explorer query the person sees before it runs, under their own permissions. (X5) | Snowflake's verified queries, Databricks Genie, Metabase Metabot with a local model | Explorer's checked query model makes it safe: the model fills in a query, never writes SQL | The model inside the network, and where it runs | L |
| **NF-19** | **Search from anywhere** (Ctrl+K): pages, dashboards, device models, help. An identifier goes to Explorer, with its audit entry | - | No search spans the product today | - | S |

### 3.4 The feed

| # | Feature | Elsewhere | What our data says | Needs | Size |
|---|---|---|---|---|---|
| **NF-20** | **A gate before a file enters.** Too short, or too unlike the last files: it waits for a person instead of changing every figure | DIRBS refuses such a dump at import | 2.7: at half the usual size, no false stop in 240 files | - | S |
| **NF-21** | **Off for now (2026-12-22): no further dump can be asked for.** A new full dump, compared. Ask the operator for one now, then twice a year. PI compares it with its own state, reports the difference and starts again from the truth. The January dump covered about a month, so a new one also leaves out whatever was silent for that month: compare first, then decide | - | 2.3: at least 31% of active bindings are leftovers, and no document asks for a second dump | **The operator**: the same file as in January | M |
| **NF-22** | **Evidence file for the operator.** One click for a flagged day: counts, examples, the questions to answer. (D1) | - | Two such files were written by hand this autumn | - | M |
| **NF-23** | **SIM catalogue.** What the TAC list is for handsets, for cards: a range of IMSIs gives the card type, the supplier, the batch, physical or eSIM | - | It would answer the eSIM question in the backlog, and show which **SIMs**, not only which phones, a 2G/3G switch-off strands | **Ganjineh or the card team**: one file | M |

### 3.5 Governance

| # | Feature | Elsewhere | What our data says | Needs | Size |
|---|---|---|---|---|---|
| **NF-24** | **One rule for taking identifiers out.** A reason, and a daily allowance; over it, a second person. (G2) | Palantir's checkpoints | A campaign list always needs a reason and a second person. Explorer's export gives anyone allowed to look up and export up to 10,000 rows of numbers, as often as they like, with an audit entry only | Your decision on the allowance | S |
| **NF-25** | **Who looked at what.** Unusual reading: very many lookups, odd hours, the same number by many people, one's own number. (G4) | Hospitals: FairWarning, Epic's break-the-glass | The audit log is complete and sealed, and can only be searched | - | M |
| **NF-26** | **Access review.** Twice a year a manager confirms each person's roles, with last sign-in and permissions never used beside them | - | The Users page shows the last sign-in; nothing asks the question | - | S |
| **NF-27** | **A training copy** on the fictional estate, for new people and for demonstrations | - | The generator exists (`Sqm.Synthetic`) | A place to run it | S |
| **NF-28** | **Official extract.** One identifier's record as a PDF: its history, who asked, when, for what case, and the day the data ends. For complaints and legal requests | - | Explorer shows the history; one identifier's record cannot be printed or exported | Your decision: who may sign one | S |

### 3.6 Smaller ideas

Small, and better done beside something else than alone: a mark for the dashboards a team treats as official; starting sets
of permissions for a new role (October); full screen that turns from one dashboard to the next on a wall; two segments
side by side, as two periods can be compared today.

---

## 4. The modules, one by one

My judgement: **strong** - little to add; **good** - clear gaps; **thin** - the need is larger than what is there.

| Module | Judgement | The gap that matters most |
|---|---|---|
| Dashboards | Strong | 33 kinds of card, none from Planning |
| Devices | Good | The list cannot be narrowed to 5G, eSIM or LTE |
| Explorer | Strong for one identifier, thin for many | Names no current handset; a saved query cannot be shared |
| Planning | Strong | Counts a phone's second IMEI as a new handset |
| Risk signals | Careful method, thin workflow | Capped lists; no decision can be recorded |
| Data quality | Good | Knows, and tells nobody |
| Imports | Strong engine | A person uploads each file; no gate; no message when it is late |
| Campaign lists | Strong control, thin use | Two views only; no result |
| Integration API | Good | No swap answer; no view of who calls what |
| Monitoring and audit | Strong | Records everything, analyses little of who reads what |
| Administration and sign-in | Strong | No single sign-on, no access review |
| Help | Strong | No page says what is new |
| Notifications | **Missing** | NF-13 |

### Dashboards

*Works well:* the builder, sharing, templates, exports, and a caveat on each card that needs one.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-01** | **Planning cards** (switch-off, eSIM, IoT, lifecycle, other slot) and a template for managers | Planning is where the decisions are, and it cannot be put on a dashboard. Use the page's own trends, recomputed for every file; the stored daily history changed definition this autumn and must not be drawn as it is | M |
| **IM-02** | **A text card and a goal line** | A dashboard for a meeting needs a sentence and a target. Metabase has both | S |
| **IM-03** | **Earlier versions**, with restore | One definition is kept; a mistaken save is final. Metabase keeps fifteen | S |

Backlog, unchanged: finished rows for filtered breakdowns.

### Devices

*Works well:* one page per model, new models, curated images.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-04** | **Filter the list by capability**: LTE, 5G, eSIM, satellite, SIM slots | The page shows them; the list cannot ask for them | S |
| **IM-05** | **Mark a model held by a handful of SIMs**, and leave it out of New models unless asked | 2.9: the largest new "model" is 79,303 handsets on 23 SIMs | S |
| **IM-06** | **On the model's page: where its users came from, and went to** | Stored already for Lifecycle | S |
| **IM-07** | **Vendor names: an editor with a preview** of what each change moves (October) | A table with no page. Phones sold as Nokia stand under three vendors: HMD, Nokia and Microsoft | M |

### Explorer

*Works well:* one search box for four identifiers, a readable history, a cost shown before a query runs.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-08** | **Name the current handset**, and how sure that is | 2.3: possible for 96.5% of SIMs. It is the first question a support person has | S |
| **IM-09** | **Paste a list, get one line for each**, the ones not found included (October) | Analysts receive lists. Advanced accepts 1,000 values in a condition but does not answer one by one; the integration API does, 50 at a time | M |
| **IM-10** | **Share a saved query** with a role or a person | It belongs to one person; dashboards can be shared | S |
| **IM-11** | **More to ask by**: LTE, 5G, eSIM, planning class, first seen | None is a field today | M |
| **IM-12** | **Two identifiers side by side** (October) | A common step in an investigation | S |

### Planning

*Works well:* every figure is a snapshot that can be opened again; what cannot be known is said.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-13** | **Learn how each model's two IMEIs relate** at each planning run, and keep it in a table. Use it in Lifecycle, in Explorer's pairs and wherever IMEIs are counted as phones. For iPhones, two IMEIs of one model on one number are one phone, when both are in one TAC | 2.1: one in five of the changes shown is not a change. The replacement rates on the page move with it | M |
| **IM-14** | **Enter the operator's bands on a page** | They are a deployment setting today, and still empty | S |
| **IM-15** | **Campaign lists from more views**: other slot, lifecycle age, IoT | The approval steps exist; only switch-off and eSIM use them | M |

Backlog, unchanged: time to a change per model; VoLTE; trackers (the last two closer with NF-09).

### Risk signals

*Works well:* measured thresholds, every reason in words, no score pretending to be a verdict.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-16** | **Cap the entity, not the list.** With clean evidence it is a *Risk signal*; with any of it set aside it stays an *Anomaly*. A standing test compares each list with the reference month and brings the cap back by itself. RepeatedSimChange7 keeps its cap | 2.4: five of the six lists are back to their clean length | S |
| **IM-17** | **New since the last run**, and a filter for it (October) | Reviewers read the same 500 entries again | S |
| **IM-18** | **What this limit would have listed before** (October) | The current distribution is shown beside each rule; earlier runs are not | M |

### Data quality

*Works well:* four checks against ordinary days, and categories explained in both languages.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-19** | **Watch three more measures**: file size, SIM changes, handset changes, against the last 28 files | 2.7. The file became 30% smaller on 21 October, when the shifted IMEIs ended; nothing in the product remarked on it | S |
| **IM-20** | **A defect has a life**: seen, assigned, sent to the operator, closed with a reason | The multi-number defect has been open since July, and its state is only in a document. OpenMetadata's incident manager is the pattern; it shares its parts with NF-02 | M |
| **IM-21** | **A trend for each category** (October's D5), **and for leftovers**: active bindings beyond one per SIM | The four checks have a trend; the categories show the latest run only. Leftovers, 31% of what we call active (2.3), are not on the page | S |

Backlog, unchanged: examples behind each count.

### Imports

*Works well:* resumable uploads, replay by date, catalogue versions with a way back.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-22** | **What a new GSMA version will do to the figures**, before it is activated | The comparison counts TACs added and changed, not the bindings behind them | M |

With NF-20, the gate. Backlog, unchanged: a machine delivering the daily file (it waits for the intake decision).

### Campaign lists

*Works well:* a reason, a second person, 72 hours, a full audit. **To add:** NF-11, IM-15, and NF-24 so that every other
export follows the same rule.

### Integration API

*Works well:* a contract of its own, scopes, idempotent intake, an event feed. **To add:** NF-01's route. The backlog holds
its other gaps (population statistics, catalogue search, machine delivery, declared swaps in the risk rules).

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-23** | **Who calls what**: calls, refusals and the last call of each client | An unused or misbehaving client cannot be seen on its page | S |

### Monitoring, audit, administration

*Works well:* health, history, a sealed audit chain, a second step for everyone, policy on a page. **To add:** NF-25,
NF-26, and single sign-on when the directory is available (in the backlog).

### Help

*Works well:* topics, a word list, an article for every card with a worked example, in both languages.

| # | Improvement | Why | Size |
|---|---|---|---|
| **IM-24** | **What's new**: a short page after each release | `CHANGELOG.md` has it; the people who use the product never see it | S |

---

## 5. October's list, item by item

| October | State today | In this study |
|---|---|---|
| N1 switch-off, N3 eSIM, N4 lifecycle, N5 IoT, N7 satellite | **Built** (`19-network-planning.md`) | IM-13 corrects N4 |
| N2 bands | Built; waits for the operator's bands | IM-14 |
| N6 second slot | Not built; now measured | NF-06 |
| F1 swap check | Not built; the parts exist | NF-01 |
| F2 IMEI compliance | Not built | NF-04 |
| F3 stolen, F4 Hamta | Wait for their files | Section 7 |
| F5 cases, F6 link graph | Not built | NF-02, NF-05 |
| F7 SIM-box indicators | Not built | Section 8: not from this data |
| D1 evidence file, D2 late-file alert | Not built | NF-22, NF-13 |
| D3 anomaly detection | Four checks; no wider rule | IM-19 |
| D4 data contract | Not written | Section 7 |
| D5 quality history | For the four checks only | IM-21 |
| D6 examples | In the backlog | - |
| X1 alerts and reports | Not built | NF-13, NF-14, NF-15 |
| X2 annotations | Not built | NF-17 |
| X3 cross-filtering | Partly: vendor and TAC | - |
| X4 forecasts | Not built | Section 8: not now |
| X5 plain questions | Not built | NF-18 |
| G1 single sign-on | Waits for the directory | Section 7 |
| G2 reason, G3 four eyes | On campaign lists only | NF-24 |
| G4 audit analytics | Not built | NF-25 |
| G5 integration API, G6 monitoring and backups | **Built** (ADR-024, 029, 035) | IM-23 |

Your first tranche of 21 October named six parts. Controlled lists, switch-off with eSIM, and lifecycle are done. The
evidence file with the late-file alert, swap check with cases, IMEI compliance, and alerts with annotations are still open.

---

## 6. The order I recommend

**First: right figures, and no silent failure.** IM-13 pairs of IMEIs, IM-16 risk cap, IM-05 false models, IM-19 three more
measures, NF-13 notification centre, NF-20 import gate. Four of the six are small. Only the notification centre is a new
part of the interface; the others change what a page already shows.

**Second: one new thing for each audience.**

| Audience | What |
|---|---|
| Fraud and security | NF-01 swap check, IM-17 new since the last run |
| Planning and management | IM-01 planning cards, NF-17 notes on the time axis |
| Marketing | NF-06 the other slot, NF-07 physical phones, NF-08 brand retention |
| Support | IM-08 current handset |
| Compliance | NF-24 one rule for taking identifiers out |

**Third: the larger pieces.** NF-02 cases, then NF-03 machine SIM in a phone and NF-04 compliance classes, which both feed
it; NF-09 tags; the rest of Explorer (IM-09 to IM-12); NF-15 monthly report; NF-25 who looked at what.

**When their module is open anyway:** everything else. Most of it is small and rides along with the work beside it.

NF-04 and NF-21 read or rebuild the largest tables. They are cheaper after the move to dedicated hardware.

---

## 7. What waits for other people

| From | What | It opens |
|---|---|---|
| **The operator** | **A new full dump**, the same file as in January. **Not possible for now (2026-12-22)** | NF-21. The largest gain in accuracy there is |
| The operator | What a removal means, and when it is sent (D4, a written data contract) | A sound meaning for "active" |
| The operator | The LTE and 5G band numbers | The band view, which matches nothing until then |
| The operator | Corrected files for 15 September to 20 October | True figures for those five weeks |
| Ganjineh or the card team | IMSI ranges with card type | NF-23; physical SIM against eSIM |
| Whoever holds them | The stolen list; the national registry's extract | F3, F4 |
| The infrastructure team | A mail relay; the directory | E-mail for NF-13 and NF-15; single sign-on |
| The network team | Registrations with time, cell and the IMEI-SV | Copied handsets, software versions, true presence |

The estate's plan gives PI more than this study proposes: SIM stock, the eUICC's profiles, events as they happen
(`20-estate-landscape.md`, sections 4 and 5). None of it can start before a feed or an answer from you, so none is ranked
here. NF-01 is the first step towards one of its open questions: nobody acts on a device change today.

---

## 8. What I would not build

| Idea | Why not |
|---|---|
| SIM-box or cloned-handset detection from this feed | Published methods need call records or signalling, and SIM-box operators adapt. The feed has one line a day, without time or place (`docs/discovery/06-copied-imei-what-the-rules-can-see.md`) |
| A single risk score for a person | You decided against it, and nothing measured since argues for one. India's fraud indicator, too, gives levels |
| A regulator's duplicate limit as it stands | It would accuse about a million IMEIs here |
| A "recent bindings only" filter on dashboards | 2.9: it changes totals, which the SIM count already gives, and moves no brand's share by a full point |
| Forecasts of the capability shares | 2.9: "no change" was the better forecast. Look again after a full year |
| Streaming | One file a day |

---

## 9. How the figures were measured

All on the laptop's ClickHouse, 22 December 2026, read-only, two threads and a memory cap; counts only, no identifier was
printed or stored.

| Section | Source and sample |
|---|---|
| 2.1 pairs | `binding_history`, two blocks of 1,000,000 consecutive numbers. A pair of TACs, or a step inside a TAC, counts when three or more numbers show it; each TAC is weighed by its handsets in `agg_device_model`. Steps found on iPhone TACs are counted as no pattern: none was seen on more than four numbers, against up to 181 elsewhere. 30 of the 1,416 pairs are not in GSMA's list |
| 2.1 changes | `planning_change`, the newest run. Taken out: changes between the two TACs of a learned pair (1,281,008), and inside one TAC on a model with two IMEIs (960,544). The two checks use the first block and Lifecycle's own seven-day rule |
| 2.2 slots | `binding_by_imei`, active bindings. "Active" holds leftovers, so the share with both slots in use is an upper limit |
| 2.3 active | Totals: the figures the dashboard shows. Sample: `binding_current`, eight blocks of 50,000 consecutive numbers, 272,989 active bindings |
| 2.4 risk | `risk_sim_window`, `risk_imei_window`, `risk_sim_change_day`, the run as of 31 October. The reference (2 June to 1 July) and the October column are from ADR-014 |
| 2.5 swaps | `binding_history`, the same eight blocks |
| 2.6 machines | `binding_history`, the two blocks of 1,000,000; the one-day share on 200,000 numbers. Machine: module, modem, IoT device, vehicle, router (and dongle, for the opposite direction). Phone: smartphone, feature phone, handheld |
| 2.7 feed | `dq_daily`, `agg_change_summary_daily`, all 268 files. The rule: more than 8 robust deviations from the median of the 28 files before; 11 measures; 125 quiet days between February and July, 12 with a false alarm, 6 of them in the first nine days |
| 2.8 brands | `planning_change`, the newest run, kinds 1 to 3. Brands by the product's vendor map and every spelling GSMA uses ("Nokia" and "NOKIA" are two) |
| 2.9 | `agg_device_model`; `agg_capability_daily` for 68 files from 14 June; `binding_current`, the eight blocks |

**The query that learns the pairs of TACs**, for whoever builds IM-13:

```sql
SELECT tacs[1] AS tac, tacs[2] AS twin, count() AS numbers
FROM (
    SELECT msisdn, substring(imei, 9, 6) AS serial,
           arraySort(groupUniqArray(3)(substring(imei, 1, 8))) AS tacs
    FROM sqm.binding_history
    WHERE msisdn BETWEEN {from:UInt64} AND {to:UInt64} AND length(imei) = 14
    GROUP BY msisdn, serial
    HAVING length(tacs) = 2)
GROUP BY tac, twin
HAVING numbers >= 3
```

The step inside one TAC is found the same way: group by `msisdn` and the TAC instead, keep the numbers with exactly two
serials, and count how often each difference between them returns.

**Not checked:** which pages people use most. The department server could not be reached on the day of the study. Its audit
log would show it, and could change the order inside each group.

---

## 10. Questions for you

1. **Do you agree with the first group** (section 6)? Its visible parts would come to you as prototypes first.
   *Answered 2026-12-22: the first and the second group, as one feature.*
2. **Risk signals:** the cap is your decision (ADR-014). May it move from the list to the entity (IM-16)?
   *Answered 2026-12-22: yes, IM-16 is chosen.*
3. **Will you ask the operator for a new full dump** (NF-21)? I can prepare the request.
   *Answered 2026-12-22: not possible for now.*
4. **Swap check:** inside the product only, or also for other systems (NF-01)?
   *Asked with the prototype: inside the product only, until the owner names who may ask.*
5. **Taking numbers out:** the same reason and second person for every export, or a daily allowance (NF-24)?
   *Asked with the prototype: a reason always, 10,000 rows a day, and a second person over that.*

---

## Sources

Read in December 2026.

**Telecom APIs and number intelligence.** CAMARA: [SIM Swap](https://github.com/camaraproject/SimSwap),
[SIM Swap Time Frame](https://github.com/camaraproject/SimSwapTimeFrame), [Device Swap](https://github.com/camaraproject/DeviceSwap),
[Tenure](https://github.com/camaraproject/Tenure), [Number Recycling](https://github.com/camaraproject/NumberRecycling),
[IoT SIM Fraud Prevention](https://github.com/camaraproject/IoTSIMFraudPrevention).
[Twilio Lookup](https://www.twilio.com/docs/lookup/v2-api).
[FCC Reassigned Numbers Database](https://www.fcc.gov/reassigned-numbers-database).

**Registries and fraud.** DIRBS Core 14.1.0, [user guide](https://github.com/dirbs/Documentation/tree/master/Core/v14.1.0) and
[operator data requirements](https://github.com/dirbs/Documentation/blob/master/DIRBS_Operator_Data_Requirements.pdf).
India's [Financial Fraud Risk Indicator](https://pib.gov.in/PressReleasePage.aspx?PRID=2207376).
SIM boxes: [ASIACCS 2024](https://www.mlsec.tu-berlin.de/docs/2024d-asiaccs.pdf), [SigN](https://arxiv.org/pdf/2502.01193).
[Linkurious cases](https://doc.linkurious.com/user-manual/latest/alert-investigate/).

**IoT platforms.** Soracom [Event Handler](https://docs.soracom.io/en/services/event-handler) and
[IMEI Lock](https://docs.soracom.io/en/services/air/imei-lock); [emnify](https://docs.emnify.com/services/security);
[1NCE](https://help.1nce.com/platform-migration/feature-changes/sim-management/).

**Device and market.** [GSMA Device Map](https://www.gsma.com/newsroom/article/plan-your-route-to-a-successful-4g-5g-rollout);
[Opensignal on the second SIM](https://insights.opensignal.com/2026/11/in-the-philippines-the-second-sim-decides-who-carries-the-data/dt);
phones without a SIM slot: [iPhone Air](https://heise.de/-10688515),
[iPhone 17](https://www.macrumors.com/2025/09/09/iphone-17-esim-only-countries-list/),
[iPhone 18 Pro](https://www.macrumors.com/2026/09/09/iphone-18-pro-esim-only-countries/).

**Analytics tools.** Metabase: [alerts](https://www.metabase.com/docs/latest/questions/alerts),
[subscriptions](https://www.metabase.com/docs/latest/dashboards/subscriptions),
[events](https://www.metabase.com/docs/latest/exploration-and-organization/events-and-timelines),
[X-rays](https://www.metabase.com/docs/latest/exploration-and-organization/x-rays),
[dashboards](https://www.metabase.com/docs/latest/dashboards/introduction),
[history](https://www.metabase.com/docs/latest/exploration-and-organization/history),
[Metabot](https://www.metabase.com/docs/latest/ai/metabot).
[Tableau Pulse](https://help.tableau.com/current/online/en-us/pulse_insights_platform_insight_types.htm);
[Superset annotations](https://docs.preset.io/docs/annotations);
[Snowflake verified queries](https://docs.snowflake.com/en/user-guide/snowflake-cortex/cortex-analyst/verified-query-repository);
[Databricks Genie](https://docs.databricks.com/aws/en/genie/).

**Data quality.** OpenMetadata's [incident manager](https://docs.open-metadata.org/latest/how-to-guides/data-quality-observability/incident-manager)
and [data contracts](https://docs.open-metadata.org/latest/how-to-guides/data-contracts);
Soda [metric monitoring](https://docs.soda.io/data-observability/metric-monitoring-dashboard).

**Privacy.** Palantir [Checkpoints](https://www.palantir.com/docs/foundry/checkpoints/overview/);
[FairWarning](https://health.uconn.edu/healthcare-compliance-privacy/wp-content/uploads/sites/253/2020/10/FairWarning-FAQ-for-Managers.pdf);
Epic's break-the-glass at [UT Southwestern](https://utsouthwestern.edu/sites/campus-news/archive/year-2020/break-the-glass.html).
