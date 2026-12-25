# Explanations on the pages

Run `python tools/design-audit/help-texts.py` to refresh the English messages of 12 or more words.
The last column records each decision under [R25](roadmap.md). Leave it blank until reviewed.
Mark a text `stays`, `shortened`, `moved to` with its article, or `removed` with the text that covers it.

| Key | Words | Page | Decision |
|---|---|---|---|
| `analysis.cpu` | CPU time consumed by the API, divided by elapsed time and logical processor count. | Monitoring / Analytics | stays |
| `appearance.accent.note` | None of them is red, amber or green: those mean danger, warning and success here. | Preferences | stays |
| `appearance.failed` | Kept in this browser, but it could not be saved to your account. | Preferences | stays |
| `appearance.intro` | Saved to your account, so it follows you to any browser. It changes nothing for anyone else. | Preferences | moved to the page name tip (W5) |
| `appearance.preview.description` | Bindings on the network, by vendor. Text at this size is what most pages are made of. | Preferences | stays |
| `appearance.preview.subtitle` | The real components, as they look now. The figures are made up. | Preferences | stays |
| `appearance.typeface.persianNote` | Persian is always set in Vazirmatn; this choice is for Latin text. | Preferences | stays |
| `archive.details` | Raw readings determine the summary. Each plotted interval shows the average and peak. | Monitoring / Analytics | stays |
| `archive.detailsLow` | Raw readings determine the summary. Each plotted interval shows the average and the lowest. | Monitoring / Analytics | stays |
| `archive.noEvents` | No events in this range. Check the filters or select another period. | Monitoring / Operational logs | stays |
| `archive.scope` | All stored API runs are included by default. Choose a time range to inspect earlier activity. | Monitoring / Operational logs | stays |
| `archive.unavailable` | Could not read the archive. Check the database connection, migrations and grants. | Monitoring / Health | stays |
| `auth.changePassword.hint` | At least {n} characters. A passphrase of a few words is ideal. | Sign-in and recovery | stays |
| `auth.changePassword.why` | Your account was set up with a temporary password, or an administrator has reset it. | Sign-in and recovery | stays |
| `auth.errors.tooMany` | Too many attempts from this address. Wait a minute and try again. | Sign-in and recovery | stays |
| `auth.failures.AccountLocked` | Too many failed attempts. Try again shortly, or ask an administrator to unlock the account. | Sign-in and recovery | stays |
| `auth.failures.ChallengeExpired` | That sign-in has run out of time or attempts. Enter your password again. | Sign-in and recovery | stays |
| `auth.failures.InvalidCode` | That code is not right. Use the code showing now, or a recovery code. | Sign-in and recovery | stays |
| `auth.noAccess.ask` | Ask an administrator to grant it. Quoting the permission name above will save them guessing which one you need. | Sign-in and recovery | stays |
| `auth.recover.cannot` | This system cannot send recovery codes. An administrator can reset your password from the Users page. | Sign-in and recovery | stays |
| `auth.recover.codeWrong` | That code is not right, or it has expired. Ask for a new one. | Sign-in and recovery | stays |
| `auth.recover.done` | Every device has been signed out. Sign in with your new password. | Sign-in and recovery | stays |
| `auth.recover.intro` | We will send a code to the email address or phone number you verified on your profile. | Sign-in and recovery | stays |
| `auth.recover.sentEmail` | If that account has a verified email address, a code is on its way. It works for {n} minute. \| If that account has a verified email address, a code is on its way. It works for {n} minutes. | Sign-in and recovery | stays |
| `auth.recover.sentSms` | If that account has a verified phone number, a code is on its way. It works for {n} minute. \| If that account has a verified phone number, a code is on its way. It works for {n} minutes. | Sign-in and recovery | stays |
| `auth.signIn.rememberTitle` | Stay signed in on this browser for {n} day \| Stay signed in on this browser for {n} days | Sign-in and recovery | moved to the tip on “Remember me” |
| `auth.twoStep.intro` | Two-step sign-in asks for a code from an app on your phone or computer each time you sign in, so a stolen password is not enough. Any authenticator app works. | Sign-in and recovery | stays |
| `auth.twoStep.save` | Save these recovery codes somewhere safe. If you lose your phone, each one signs you in once. They will not be shown again. | Sign-in and recovery | stays |
| `brands.basis` | {n} change of handset, both brands known. \| {n} changes of handset, both brands known. | Network planning | stays |
| `brands.sameModel` | {n} change to the same model again is left out. \| {n} changes to the same model again are left out. | Network planning | stays |
| `brands.unfilteredOnly` | These figures are for the whole network only. Clear the filters to see them. | Network planning | stays |
| `capabilities.lowCoverage` | Only {share} of the base can be assessed for this — treat the percentage as indicative, not representative. | Devices | stays |
| `capabilities.overlap` | Percentages are of devices whose capability is known. These categories overlap: one handset can appear in several, so they do not sum to 100%. | Devices | stays |
| `charts.asOfLastDelivered` | as of {day}, the last of {n} delivered day \| as of {day}, the last of {n} delivered days | Shared charts | stays |
| `charts.feedFlaggedMonth` | Feed looked wrong on {n} day of this month: {reasons}. Figures may be distorted. \| Feed looked wrong on {n} days of this month: {reasons}. Figures may be distorted. | Shared charts | stays |
| `charts.feedFlaggedWeek` | Feed looked wrong on {n} day of this week: {reasons}. Figures may be distorted. \| Feed looked wrong on {n} days of this week: {reasons}. Figures may be distorted. | Shared charts | stays |
| `currentUse.asOf` | As of {day}, the newest day in the data. Exact to the day, not to the hour. | Explorer | stays |
| `currentUse.handsetHelp` | The handset in use now, from the bindings the feed has not removed. When there are several, the newest is named only if it arrived clearly later than the rest and has stayed a week. | Explorer | moved to the tip on the card’s title |
| `currentUse.notRecent` | No new SIM or handset in the last {n} day \| No new SIM or handset in the last {n} days | Explorer | stays |
| `currentUse.ownerChange.possible` | Possibly: {n} day without a SIM before this one \| Possibly: {n} days without a SIM before this one | Explorer | stays |
| `currentUse.recent` | New SIM or handset in the last {n} day \| New SIM or handset in the last {n} days | Explorer | stays |
| `currentUse.swapHelp` | When the SIM or the handset last changed. A handset tried for less than a week is not a change, and one that has just come beside an older one is only marked as new. Look here before you change anything sensitive on the account. | Explorer | moved to the tip on the card’s title |
| `currentUse.why.likely` | {n} handset is active. This one arrived clearly later than the rest. \| {n} handsets are active. This one arrived clearly later than the rest. | Explorer | stays |
| `currentUse.why.unclear` | {n} handset is active and it is not clear that it is the one in use, so none is named. \| {n} handsets are active and none is clearly the one in use, so none is named. All of them are in the list below. | Explorer | stays |
| `dashboard.card.blockedEdit` | Remove it from the card's menu, or keep it for those who can see it. | Dashboards | stays |
| `dashboard.card.broken` | This card could not be loaded. The rest of the dashboard is not affected. | Dashboards | stays |
| `dashboard.card.currentPopulationNote` | A figure for the latest refreshed delivery; the dashboard's range ({range}) does not apply. | Dashboards | read aloud with its badge, and moved to the Dashboards article (W10) |
| `dashboard.card.deviceTypesTip` | What the list is made of: the type of each SIM’s most frequent handset model. | Dashboards | moved to the tip on the card’s title |
| `dashboard.card.evidenceQualityTip` | Listed on clean evidence, against listed only through rows that match a known fault in the daily files. An all-time count has no such split. | Dashboards | moved to the tip on the card’s title |
| `dashboard.card.fixedWindowNote` | Each rule counts over its own window; the dashboard's range ({range}) does not apply. | Dashboards | removed: risk cards never carried it, and an Explorer card says `dashboard.card.queryDaysNote` (W10) |
| `dashboard.card.networkWideNote` | The dashboard's filters do not apply to this widget: its source has no breakdown to filter. | Dashboards | read aloud with its badge, and moved to the Dashboards article (W10) |
| `dashboard.card.older` | These settings are from an older version and could not be upgraded. | Dashboards | stays |
| `dashboard.card.overviewTip` | How many each rule lists at its configured threshold, and how strong the evidence is. | Dashboards | moved to the tip on the card’s title |
| `dashboard.card.queryDaysNote` | Its query sets its days, the latest day or its own last days of data; the dashboard's range ({range}) does not apply. | Dashboards | read aloud with its badge, and moved to the Dashboards article (W10) |
| `dashboard.card.short` | Cards over the same data: ready templates, and the dashboards you make from them. | Dashboards | moved to the page name tip |
| `dashboard.card.simChangeEvidenceTip` | Numbers whose SIM changed, by day. Grey: set aside because the file listed one SIM under several numbers. Shaded days were flagged. | Dashboards | moved to the tip on the card’s title |
| `dashboard.card.staleRisk` | Risk figures are as of {date}. The data has changed since. New ones are worked out while the import worker is idle. | Dashboards | stays |
| `dashboard.card.statusTip` | The highest level each rule can reach now, and which faults in the daily files hold it down. | Dashboards | moved to the tip on the card’s title |
| `dashboard.cards.blockages.empty` | Nothing is blocked: every failed day has been imported again or has nothing waiting behind it. | Dashboards | stays |
| `dashboard.cards.capabilities.volte.noTotal` | {lead} because the GSMA dataset does not contain it: the band list mentions VoLTE in {n} records, and the IMS fields describe emergency calling rather than VoLTE. A proxy would look like an answer without being one. | Dashboards | stays |
| `dashboard.cards.capabilities.volte.ofTotal` | {lead} because the GSMA dataset does not contain it: the band list mentions VoLTE in {n} records of {total}, and the IMS fields describe emergency calling rather than VoLTE. A proxy would look like an answer without being one. | Dashboards | stays |
| `dashboard.cards.classMix.overlap` | Subscribers overlap across classes: someone with a phone and a tablet is counted in both, and the shares are of these counts, so they sum to 100%. | Dashboards | stays |
| `dashboard.cards.daily.reading.both` | File events and estimated active bindings use separate charts. | Dashboards | shortened |
| `dashboard.cards.days.flagged.byDay` | {count} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted; hover a day for what was found. | Dashboards | stays |
| `dashboard.cards.days.flagged.byMonth` | {count} contains {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted; hover a month for what was found. \| {count} contain {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted; hover a month for what was found. | Dashboards | stays |
| `dashboard.cards.days.flagged.byWeek` | {count} contains {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted; hover a week for what was found. \| {count} contain {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted; hover a week for what was found. | Dashboards | stays |
| `dashboard.cards.days.flagged.report.byDay` | {count} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted. | Dashboards | stays |
| `dashboard.cards.days.flagged.report.byMonth` | {count} contains {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted. \| {count} contain {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted. | Dashboards | stays |
| `dashboard.cards.days.flagged.report.byWeek` | {count} contains {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted. \| {count} contain {days} whose file looked unlike the ordinary days - IMEIs shifted by a digit, or SIMs carrying several numbers. Their figures may be distorted. | Dashboards | stays |
| `dashboard.cards.days.missing.byDay` | {count} from the source and appears as a gap rather than an interpolated point: {days}. \| {count} from the source and appear as gaps rather than interpolated points: {days}. | Dashboards | stays |
| `dashboard.cards.days.missing.byMonth` | {count} from the source: {days}. A month with no delivered day is a gap; any other month shows its last delivered day. | Dashboards | stays |
| `dashboard.cards.days.missing.byWeek` | {count} from the source: {days}. A week with no delivered day is a gap; any other week shows its last delivered day. | Dashboards | stays |
| `dashboard.cards.distribution.overlap` | Subscribers overlap across these groups: someone with a phone and a tablet is counted in both, so the shares can sum to more than 100%. | Dashboards | stays |
| `dashboard.cards.enrichment.caption` | Every active row, accounted for: what the dashboard counts, and what it leaves out. | Dashboards | stays |
| `dashboard.cards.enrichment.footer` | The five figures sum to {total} active rows. The enrichment ceiling is set by unknown-device rows, not by gaps in the GSMA database. | Dashboards | stays |
| `dashboard.cards.enrichment.rows.invalid.note` | 14 digits no handset could carry: a zero TAC, a shifted IMEI, or a reporting body GSMA never had. Left out of every count. | Dashboards | stays |
| `dashboard.cards.enrichment.rows.malformed.note` | Numeric but not 14 digits, so no handset can be named. Left out of every count; worth raising with the source. | Dashboards | stays |
| `dashboard.cards.enrichment.rows.unknown.note` | No handset: the source wrote 000000. Stored, and left out of every count. | Dashboards | stays |
| `dashboard.cards.explorer.exact` | Counts are exact. {n} row read in {time} ({verdict}). \| Counts are exact. {n} rows read in {time} ({verdict}). | Dashboards | stays |
| `dashboard.cards.explorer.groupsAsTable` | {shown} of {n} group - drawn as a table: a bar chart needs exactly one group column and a count. \| {shown} of {n} groups - drawn as a table: a bar chart needs exactly one group column and a count. | Dashboards | stays |
| `dashboard.cards.explorer.prompt` | Runs only when you press Run: each run is audited and counts against the Explorer’s budget. | Dashboards | stays |
| `dashboard.cards.feedTrend.caption` | Each daily file judged against the ordinary days ({dates}): a day is flagged when a rate is above {multiplier}× their median. | Dashboards | stays |
| `dashboard.cards.feedTrend.footer.chart` | {flagged} of {n} measured day in this range was out of line (shaded). \| {flagged} of {n} measured days in this range were out of line (shaded). | Dashboards | stays |
| `dashboard.cards.feedTrend.footer.chartReference` | {flagged} of {n} measured day in this range was out of line (shaded); the dashed lines are where each check flags a day. \| {flagged} of {n} measured days in this range were out of line (shaded); the dashed lines are where each check flags a day. | Dashboards | stays |
| `dashboard.cards.feedTrend.footer.table` | {flagged} of {n} measured day in this range was out of line. \| {flagged} of {n} measured days in this range were out of line. | Dashboards | stays |
| `dashboard.cards.flaggedDays.caption.both` | Days whose file looked unlike the ordinary days, and days the source never delivered, newest first. | Dashboards | stays |
| `dashboard.cards.freshness.rebuildingTitle` | The marts are being rebuilt. Figures are from the last complete delivery. | Dashboards | moved to the tip on “Why the figures are older” |
| `dashboard.cards.modelArrivals.firstWeeks` | The first weeks after {date} are mostly models the initial dump's month happened to miss, not new arrivals. | Dashboards | stays |
| `dashboard.cards.modelNetworkAge.firstSeen` | First seen {date}, named on {n} day. \| First seen {date}, named on {n} days. | Dashboards | stays |
| `dashboard.cards.modelNetworkAge.firstSeenDump` | First seen {date} (in the initial dump), named on {n} day. \| First seen {date} (in the initial dump), named on {n} days. | Dashboards | stays |
| `dashboard.cards.modelNetworkAge.note` | Days since the feed first named one of its handsets - not the age of any handset. | Dashboards | stays |
| `dashboard.cards.newModels.top` | Top {shown} of {n} model first seen between {from} and {to}. \| Top {shown} of {n} models first seen between {from} and {to}. | Dashboards | stays |
| `dashboard.cards.newModels.total` | {n} model first seen between {from} and {to}. \| {n} models first seen between {from} and {to}. | Dashboards | stays |
| `dashboard.cards.periodComparison.uneven` | The two periods have different numbers of delivered days, so their totals are not like for like. A missing day is never filled in; switch the widget to a daily average to compare them fairly. | Dashboards | stays |
| `dashboard.cards.quickLookup.explorerNote` | Opens the Explorer with this filled in. Not saved with the dashboard. | Dashboards | stays |
| `dashboard.cards.risk.deviceTypes.caption` | {title}: listed at the configured threshold, by device type of the {basis}. | Dashboards | stays |
| `dashboard.cards.risk.distribution.caption` | {title}: every stored entity by its count; values under {floor} are not stored. | Dashboards | stays |
| `dashboard.cards.risk.distribution.captionAsOf` | {title}: every stored entity by its count, as of {date}; values under {floor} are not stored. | Dashboards | stays |
| `dashboard.cards.risk.distribution.noRaw` | This rule has no count before the screens, so only clean counts are drawn. | Dashboards | stays |
| `dashboard.cards.risk.evidenceQuality.caption` | Over the threshold on clean evidence, against over it only through feed defects. | Dashboards | stays |
| `dashboard.cards.risk.evidenceQuality.captionAsOf` | Over the threshold on clean evidence, against over it only through feed defects, as of {date}. | Dashboards | stays |
| `dashboard.cards.risk.evidenceQuality.footer` | Feed defects only: entities that cross the threshold only through rows matching known feed defects, or whose evidence was mostly set aside. They are listed under data quality, not as risk. | Dashboards | stays |
| `dashboard.cards.risk.evidenceQuality.naTitle` | An all-time count has no raw count and no share set aside. | Dashboards | stays on the risk list; on the evidence quality card it is the tip on “n/a” |
| `dashboard.cards.risk.list.prompt` | Lists identifiers, so it runs only when you press Run. Each run is audited. | Dashboards | stays |
| `dashboard.cards.risk.observedLevel` | Observed, not proven: a level states how strong the evidence is, never that anyone did anything. | Dashboards | stays |
| `dashboard.cards.risk.overview.captionAsOf` | Entities listed by each rule at its configured threshold, as of {date}. | Dashboards | stays |
| `dashboard.cards.risk.simChangeEvidence.caption` | Numbers whose SIM changed, by day: counted, and set aside because the feed listed one of their SIMs under several numbers. | Dashboards | stays |
| `dashboard.cards.risk.status.flagged` | {checks} — {n} flagged day in the window \| {checks} — {n} flagged days in the window | Dashboards | stays |
| `dashboard.cards.signals.caption` | Facts about the feed and its identifiers, counted with each measures run. Nothing here is evidence about a subscriber. | Dashboards | stays |
| `dashboard.cards.signals.captionAsOf` | Facts about the feed and its identifiers, counted with each measures run - data through {date}. Nothing here is evidence about a subscriber. | Dashboards | stays |
| `dashboard.cards.signals.footer` | A binding can be in more than one category. SIMs and IMEIs are estimated (about 0.5%); bindings and numbers are exact. Shares are of the category's base: all bindings for identifiers, the history for sequences and periods. | Dashboards | stays |
| `dashboard.cards.simHandset.caption` | Subscribers who moved to a different SIM or a different device, per day. | Dashboards | stays |
| `dashboard.cards.simHandset.sameDay` | Same-day definition: the number has a remove carrying one SIM (or handset) and an add carrying another on the same date. A change spanning midnight is not counted, so these are a floor, not a total. | Dashboards | stays |
| `dashboard.cards.simHandset.shaded` | Shaded days: the feed itself looked wrong. From 2026-07-27 SIMs began carrying several numbers a day, and from 2026-09-15 IMEIs arrived shifted by a digit; both show here as SIM and handset changes that did not happen. | Dashboards | stays |
| `dashboard.cards.top.notes.bindings` | {term} are number + SIM + handset combinations. A dual-SIM phone serving two numbers counts twice, so this runs higher than the handset count for the same vendor. Switch to Handsets to compare. | Dashboards | stays |
| `dashboard.cards.top.notes.handsets` | {term} are distinct IMEIs. These do not overlap — a handset belongs to exactly one vendor — so the values add up. Excludes the {code} population, which has no handset to count. | Dashboards | stays |
| `dashboard.cards.top.notes.subscribers` | {term} are distinct phone numbers, and these values {overlap}: someone owning a Samsung and an Apple handset is counted under both. The percentages therefore sum to more than 100%. | Dashboards | stays |
| `dashboard.cards.trend.caption` | Estimated active number, SIM and handset combinations at day’s end. | Dashboards | shortened |
| `dashboard.cards.trend.coverage.month` | {n} day, {dates}, by calendar month. \| {n} days, {dates}, by calendar month. | Dashboards | stays |
| `dashboard.cards.trend.coverage.week` | {n} day, {dates}, by ISO week (Monday to Sunday). \| {n} days, {dates}, by ISO week (Monday to Sunday). | Dashboards | stays |
| `dashboard.cards.vendorMovement.eventsNote` | These are {events}, not devices — one SIM moving between handsets thirty times contributes thirty adds and thirty removes and changes the population by nothing. Switch to Growth for the population figure. | Dashboards | stays |
| `dashboard.cards.vendorMovement.help.growth` | Population now against the first delivery, relative to the network. Shown in points of share gained or lost, because every absolute change is negative. | Dashboards | stays |
| `dashboard.cards.vendorMovement.help.movement` | Add and remove events in the window. Counts events, not devices — a SIM that moves between handsets repeatedly appears many times and changes the population by nothing. | Dashboards | stays |
| `dashboard.cards.vendorMovement.help.share` | Active bindings now, as a share of the whole network. The figure to use for "how big is this vendor". | Dashboards | stays |
| `dashboard.cards.vendorMovement.initialDump` | The starting point is the initial dump, which covers a 30-day window rather than an instant and averages 1.57 handsets per SIM — so part of the network's decline is that over-count being resolved, not devices leaving. | Dashboards | stays |
| `dashboard.cards.vendorMovement.network` | Network: {start} → {end} ({change}). Bars show each vendor's change {against} that, so positive means share gained even where the count fell. | Dashboards | stays |
| `dashboard.cards.vendorMovement.normalisedNote` | Shown as a percentage of each vendor's own population, so a small vendor with a big swing is comparable to a large one. | Dashboards | stays |
| `dashboard.cards.vendorMovement.shareNote` | {n} active bindings across the network. A binding is one number + SIM + handset, so a subscriber with two handsets counts twice. | Dashboards | stays |
| `dashboard.cards.workerHealth.inApi` | A worker runs inside the API process: restarting the API stops its import. | Dashboards | stays |
| `dashboard.cards.workerHealth.staleLeases` | {n} stale lease: a job a worker stopped renewing. \| {n} stale leases: a job a worker stopped renewing. | Dashboards | stays |
| `dashboard.catalogue.about.cannot` | You cannot add this: it needs {permissions}. A dashboard never grants access to data. | Dashboards | stays |
| `dashboard.catalogue.configureNote` | Set it up; the preview is the widget itself, on real data. | Dashboards | stays |
| `dashboard.catalogue.filters.fixedWindow` | Uses each rule's own fixed window; the date range does not apply. | Dashboards | stays |
| `dashboard.catalogue.selectNote` | Choose what to show. Every widget reads only the data you are allowed to see. | Dashboards | stays |
| `dashboard.catalogue.selectOne` | Select a widget to see what it shows, how it counts and what it needs. | Dashboards | stays |
| `dashboard.discard.message` | Everything you changed since you started editing will be lost. The saved dashboard stays as it is. | Dashboards | stays |
| `dashboard.errors.gone` | This dashboard no longer exists, or it is no longer shared with you. | Dashboards | stays |
| `dashboard.explorerSettings.eventsNote` | The event log needs a date range. Set “Last days of data” below - stored as a number of days and counted back from the log’s last day each time it runs - or add a date condition here. | Dashboards | stays |
| `dashboard.explorerSettings.sharedNote` | Numbers, SIMs and handsets can be counted but not filtered, grouped or shown: a dashboard is shared, and its definition never holds an identifier. The server checks the query again when the dashboard is saved. | Dashboards | stays |
| `dashboard.exporting.csvAll` | A ZIP with one CSV per widget was downloaded; about.txt says what each file is. | Dashboards | stays |
| `dashboard.exporting.csvScope` | Each file says what it holds - the rows on the card, its top N, or the full result - in its name and in about.txt. A capped file is never called full. | Dashboards | stays |
| `dashboard.exporting.csvSome` | A ZIP with {n} CSV file for {asked} widgets was downloaded; about.txt says which were left out and why. \| A ZIP with {n} CSV files for {asked} widgets was downloaded; about.txt says which were left out and why. | Dashboards | stays |
| `dashboard.exporting.notInCsv` | Launchers have no data, and risk lists and Explorer queries export from their own menus after a run. | Dashboards | stays |
| `dashboard.exporting.printed` | Sent to the print dialog. Choose “Save as PDF” there to keep a file. | Dashboards | stays |
| `dashboard.exporting.ready` | {ready} of {n} widget is ready. \| {ready} of {n} widgets are ready. | Dashboards | stays |
| `dashboard.exporting.reasons.interactive` | runs only on request: run it on the dashboard and export it from its own menu | Dashboards | stays |
| `dashboard.exporting.reportNote` | Prepared by the server from the data you may see, then drawn as a report. | Dashboards | stays |
| `dashboard.exporting.reportScope` | The report is light whatever your theme, and every card says what its data is as of. | Dashboards | stays |
| `dashboard.exporting.savedParts` | Saved as {n} images: the dashboard is taller than one image can be. | Dashboards | stays |
| `dashboard.exporting.showUnavailable` | Show them as cards that say why, instead of leaving them out | Dashboards | stays |
| `dashboard.form.viewNote` | By default a widget follows the dashboard. Set one here only when this widget should differ; the card then says so. | Dashboards | stays |
| `dashboard.leave.message` | You have unsaved changes to this dashboard. Leaving discards them; the saved dashboard stays as it is. | Dashboards | stays |
| `dashboard.lens.rangeNote` | counted back from the latest day in the data, not from today | Dashboards | stays |
| `dashboard.lens.slow` | · combined filters, and breakdowns by subscribers or handsets, take a few seconds | Dashboards | stays |
| `dashboard.naming.duplicateNote` | A private copy with the same description; who it is shared with is not copied. | Dashboards | stays |
| `dashboard.naming.newNote` | An empty dashboard of your own; only you can see it until you share it. | Dashboards | stays |
| `dashboard.naming.useNote` | A copy of the template, private to you, that you can change. The template itself stays as it is. | Dashboards | stays |
| `dashboard.page.binding` | A {binding} is one number + SIM + handset combination ({identifiers}). One subscriber can hold several. | Dashboards | moved to the dashboard name tip when a visible card counts bindings (W5) |
| `dashboard.page.dataThrough` | Data through {date}. | dashboard | removed from the dashboard line, shell.currentData supplies the date (W5) |
| `dashboard.page.emptyEditing` | Add the first one: every widget reads the data you are allowed to see. | Dashboards | stays |
| `dashboard.page.leftOut` | {n} widget of this template is left out: {widgets}. \| {n} widgets of this template are left out: {widgets}. | Dashboards | stays |
| `dashboard.page.needsWideScreen` | Dragging and resizing need a wide screen. Each card's menu moves and resizes it here. | Dashboards | stays |
| `dashboard.page.notFound` | This dashboard does not exist, or it is not shared with you. | Dashboards | stays |
| `dashboard.page.refreshed` | Refreshed {time}. | dashboard | stays with Refresh in the dashboard menu (W5) |
| `dashboard.problems.identifiers` | A dashboard query may not filter, group or show numbers, SIMs or handsets; count them instead. | Dashboards | stays |
| `dashboard.remove.what` | This deletes the dashboard {name} - its widgets and layout. It cannot be undone. No data is deleted: every figure on it stays where it comes from. | Dashboards | stays |
| `dashboard.report.asOfNote` | Each card says what its own data is as of: the sources are refreshed at different times. | Dashboards | stays |
| `dashboard.report.binding` | A binding is one number + SIM + handset combination. Subscriber, SIM and handset counts are estimates (about 0.5%). | Dashboards | stays |
| `dashboard.report.status.interactive` | Not included: it runs only on request. Run it on the dashboard and export it from its own menu. | Dashboards | stays |
| `dashboard.settings.refreshNote` | The data changes once a day. Risk lists and Explorer queries never refresh by themselves: each run is audited. | Dashboards | stays |
| `dashboard.sharing.full` | This dashboard has the most grants it can have ({max}). Share with a role instead. | Dashboards | stays |
| `dashboard.sharing.linkNote` | A link opens it only for someone it is shared with, after signing in. It grants nothing by itself. | Dashboards | stays |
| `dashboard.sharing.what` | Sharing shares the arrangement, never data: each person sees each widget only with their own permissions, and a widget they may not see shows them what it needs instead. {canEdit} works only for people who also hold dashboard.edit; nobody but you can share it further. | Dashboards | stays |
| `dashboard.templates.dataOperations.description` | Freshness, the import queue and workers, blocked and missing days, recent imports and feed quality. | Dashboards | stays |
| `dashboard.templates.management.description` | How many, how ready for what is coming, and which brands the customers move between. | Dashboards | stays |
| `dashboard.templates.securityRisk.description` | Risk-signal readiness, evidence quality, the overview per rule, and the rule lists - run on request. | Dashboards | stays |
| `dashboard.templates.support.description` | Data freshness, the population in brief, lookups, SIM and handset changes, and popular devices. | Dashboards | stays |
| `dashboard.types.change.daily.description` | Daily adds, removals, net events and events without a state change. | Dashboards | shortened |
| `dashboard.types.change.periodComparison.description` | One daily figure for the dashboard’s range against the period before it, or against dates you choose. | Dashboards | stays |
| `dashboard.types.change.simHandset.description` | Numbers that moved to a different SIM or a different handset, per day. | Dashboards | stays |
| `dashboard.types.change.vendorMovement.description` | Vendors by add/remove movement, by share of the population, or by growth against the network. | Dashboards | stays |
| `dashboard.types.device.capabilities.description` | How much of the population supports LTE, 5G, eSIM and IMS emergency calling. | Dashboards | stays |
| `dashboard.types.device.distribution.presets.operatingSystems` | Android, iOS and the rest, normalised for case and whitespace. Click to filter. | Dashboards | stays |
| `dashboard.types.device.modelArrivals.description` | How many models were first seen per month or week since the first daily file. | Dashboards | stays |
| `dashboard.types.device.newModels.description` | Models the daily files named for the first time in the dashboard’s date range. | Dashboards | stays |
| `dashboard.types.device.top.description` | The largest vendors, manufacturers, models or TACs, as a bar chart or a table. | Dashboards | stays |
| `dashboard.types.device.top.presets.models` | The ten most common models, without the unknown-device bucket that would dwarf them. | Dashboards | stays |
| `dashboard.types.metric.kpi.description` | One headline figure - bindings, subscribers, SIM cards, handsets, physical phones, unknown devices or TAC coverage - with what it does and does not count. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.activeBindings` | Rows in the current state: one per distinct number-SIM-handset combination. This is the grain of the whole dataset, not a count of people. A row with no handset, its IMEI 000000 or malformed, is stored and left out here and in every figure beside it. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.distinctDevices` | Distinct 14-digit IMEIs holding an active binding - NOT a count of handsets in use today. A binding stays active until the source removes it, so a phone that has been replaced is still counted. Measured: 1.079 handsets per SIM overall, against 0.996 for bindings confirmed in the last 30 days, where the ratio is 1:1 as expected; 45% of active bindings have never appeared in a daily file at all, coming from the initial dump, which covers a 30-day window rather than an instant. A dual-SIM phone does not lower this: the GSMA record gives 77% of bindings two IMEIs, one per radio. Excludes the 000000 sentinel, which is one literal value and not a handset. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.distinctSims` | Distinct SIM identities with an active binding - not a count of SIMs in use today, for the same reason as Subscribers: 28.2% have never appeared in a daily file, 35.8% were confirmed in the last 30 days. Slightly higher than the number of subscribers because a number swapped to a new SIM has more than one IMSI - measured at 1.0017 SIMs per number, with 97.8% of numbers holding exactly one. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.distinctSubscribers` | Distinct phone numbers with at least one active binding - not a count of numbers in use today. A binding stays active until the source removes it, so a number that has gone quiet is still counted. Measured by when the feed last mentioned each number: 27.7% have never appeared in a daily file at all, coming from the initial dump; 36.1% were confirmed in the last 30 days, 22.3% within 90, and 13.9% not for over 90 days. Estimated with HyperLogLog (~0.5% error); exact counts are available via export. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.malformedImeiBindings` | Active rows whose IMEI is numeric but not 14 digits. The only genuine defect among the enrichment categories - worth raising with the source. Not the same as Unknown device: 000000 is a value the source uses on purpose for a handset it did not record, while a malformed IMEI should identify a handset and does not. Stored, and left out of every other figure, because no handset can be named. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.physicalPhones` | Handsets with a phone’s two IMEIs counted once, where the data shows which two belong together. A phone with two SIM slots has two IMEIs, and Handsets counts both once both have been used here. Models whose pair is not known stay counted by IMEI, so the true number is a little lower. Like Handsets, it includes phones that were replaced and never removed. Estimated. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.tacCoveragePercent` | Share of active bindings whose TAC (the first 8 digits of the IMEI) matched the GSMA device database, so manufacturer and model are known. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.tacMatchedBindings` | Active bindings whose TAC (the first 8 digits of the IMEI) matched the GSMA device database, so manufacturer and model are known. An exact count: TAC coverage is the same figure as a share of active bindings. What it misses is the TACs GSMA does not know. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.unknownDeviceBindings` | Rows in the current state with no handset: the source wrote 000000 for the IMEI. Stored, and left out of every other figure. Measured 2026-11-05 on two 1% samples: 99.9% came from the initial dump and no daily file has touched them since, and 93% are on a SIM that has a real handset now, so they are not subscribers with an unknown phone. | Dashboards | stays |
| `dashboard.types.metric.kpi.presets.unregisteredTacBindings` | Active bindings with a well-formed 14-digit IMEI whose TAC is absent from the GSMA database, so the model cannot be named. Counted exactly: active bindings minus those enriched from GSMA - never derived from the coverage percentage, which is rounded. A characteristic of the feed and of the GSMA export, not a defect in either. | Dashboards | stays |
| `dashboard.types.metric.kpiSummary.description` | Several headline figures in a row, from one request - the dashboard’s classic KPI row. | Dashboards | stays |
| `dashboard.types.ops.blockages.description` | Days that did not land and hold later days of their source back. | Dashboards | stays |
| `dashboard.types.ops.freshness.description` | How current the data is: the latest day, the days never delivered, the device database and the pipeline. | Dashboards | stays |
| `dashboard.types.ops.importStatus.description` | The pipeline in one line: running, queued or idle, failures in 24 hours, the last file landed. | Dashboards | stays |
| `dashboard.types.ops.tacVersion.description` | Which GSMA device database is active, and whether a newer one waits for activation. | Dashboards | stays |
| `dashboard.types.ops.workerHealth.description` | The import workers: alive, holding jobs, stale leases, and whether figures wait for queued files. | Dashboards | stays |
| `dashboard.types.planning.brands.description` | For each brand, how many customers stayed with it when they changed handset, and how many it gained and lost. | Dashboards | stays |
| `dashboard.types.planning.classes.description` | Numbers by class: what a 2G and 3G switch-off would leave them, whether they can take an eSIM, or which SIM slots of the phone ours are in. | Dashboards | stays |
| `dashboard.types.planning.classes.presets.slots` | Which numbers have our SIM in one slot of a dual-SIM phone, and which in both. | Dashboards | stays |
| `dashboard.types.planning.classes.presets.sunset` | Which numbers would lose service if 2G and 3G were switched off. | Dashboards | stays |
| `dashboard.types.planning.iot.description` | Modems, modules, trackers and other machines, by type, by what a switch-off would do to them, or by the SIMs they carried. | Dashboards | stays |
| `dashboard.types.planning.lifecycle.description` | The largest moves between vendors or models when a number changed handset. | Dashboards | stays |
| `dashboard.types.population.trend.description` | Estimated active bindings by day, week or month. | Dashboards | shortened |
| `dashboard.types.quality.enrichment.description` | Every active row accounted for: enriched from GSMA, unknown device, malformed IMEI, invalid IMEI, unregistered TAC. | Dashboards | stays |
| `dashboard.types.quality.feedTrend.description` | The daily feed-quality checks over time, as rates against the flagging line or as row counts. | Dashboards | stays |
| `dashboard.types.quality.flaggedDays.description` | Days whose file looked unlike the ordinary days, and days the source never delivered, newest first. | Dashboards | stays |
| `dashboard.types.quality.signals.description` | Identifier faults, sequences the history contradicts, and how long the feed held a binding. | Dashboards | stays |
| `dashboard.types.risk.distribution.description` | Where a rule’s threshold sits: every stored entity by its value, with the listed range shaded. | Dashboards | stays |
| `dashboard.types.risk.evidenceQuality.description` | Per rule, how many are over the threshold on clean evidence and how many only through feed defects. | Dashboards | stays |
| `dashboard.types.risk.list.description` | The IMEIs, SIMs or numbers a rule lists - run on request, audited, and opened in place. | Dashboards | stays |
| `dashboard.types.risk.list.presets.imeis` | IMEIs more SIMs were added to in 30 days than the threshold. | Dashboards | stays |
| `dashboard.types.risk.list.presets.numbers` | Numbers with a SIM change on more days in 7 than the threshold. | Dashboards | stays |
| `dashboard.types.risk.overview.description` | How many entities each rule lists at its threshold, at what level, and how many only through feed defects. | Dashboards | stays |
| `dashboard.types.risk.simChangeEvidence.description` | Numbers whose SIM changed per day: what the risk lists count, and what the screens set aside. | Dashboards | stays |
| `dashboard.types.risk.status.description` | Whether the risk figures can be read: data through, the published run, staleness and the rule set. | Dashboards | stays |
| `dashboard.types.tools.explorerAggregate.description` | A saved counts-by-group Explorer question on current bindings or the event log, run on request. | Dashboards | stays |
| `dashboard.types.tools.modelNetworkAge.description` | How long one model (TAC) has been on this network, since the feed first named one of its handsets. | Dashboards | stays |
| `dashboard.types.tools.quickLookup.description` | A box that opens a subscriber, IMSI, relationship or device lookup with the value filled in. | Dashboards | stays |
| `dashboard.widget.caveats.allTimeRuleHas` | An all-time rule has no raw count, so nothing is set aside for it. | Dashboards | stays |
| `dashboard.widget.caveats.bindingStaysActiveUntil` | A binding stays active until the source removes it, so dormant numbers and replaced handsets are still counted. | Dashboards | stays |
| `dashboard.widget.caveats.clickToFilterWorks` | Click to filter works for vendors and TACs; manufacturers and models are not dashboard filters. | Dashboards | stays |
| `dashboard.widget.caveats.countsNumbersSimsAnd` | Counts numbers, SIMs and handsets but never filters, groups or shows them: the definition is shared. | Dashboards | stays |
| `dashboard.widget.caveats.dayIsFlaggedWhen` | A day is flagged when a rate is above a multiple of the reference days’ median. | Dashboards | stays |
| `dashboard.widget.caveats.daysBehindGreenTo` | Days behind: green to 35, amber to 45, red beyond - from the observed four-week delivery lag. | Dashboards | stays |
| `dashboard.widget.caveats.daysWhoseFileLooked` | Days a feed check flagged (shifted or malformed IMEIs, SIMs with several numbers, unknown-device rows) are shaded when you may see them. | Dashboards | stays |
| `dashboard.widget.caveats.duringMartRebuildFigures` | During a mart rebuild the figures are from the last complete delivery, and the card says so. | Dashboards | stays |
| `dashboard.widget.caveats.firstSeenIsFirst` | First seen is the first daily file that named the model - not a launch date. | Dashboards | stays |
| `dashboard.widget.caveats.firstWeeksAfterData` | The first weeks after the data starts are mostly models the dump’s month happened to miss. | Dashboards | stays |
| `dashboard.widget.caveats.firstWeeksAfterDataStarts` | The first weeks after the data starts are mostly models the initial dump’s month happened to miss. | Dashboards | stays |
| `dashboard.widget.caveats.forSimRulesType` | For SIM rules the type is that of the SIM’s most frequent TAC in 20 days. | Dashboards | stays |
| `dashboard.widget.caveats.from20260727` | From 2026-07-27 SIMs carried several numbers a day and from 2026-09-15 IMEIs arrived shifted - both show as changes that did not happen. | Dashboards | stays |
| `dashboard.widget.caveats.growthIsShownAgainst` | Growth is shown against the network, which fell over the same span; when it starts at the initial dump, part of that fall is the dump’s over-count resolving. | Dashboards | stays |
| `dashboard.widget.caveats.listsIdentifiersRunsOnly` | Lists identifiers: runs only when you press Run, and each run is audited. | Dashboards | stays |
| `dashboard.widget.caveats.missingDayAddsNothing` | A missing day adds nothing; when the two periods have different numbers of delivered days, compare daily averages. | Dashboards | stays |
| `dashboard.widget.caveats.modelsInInitialDump` | Models in the initial dump were seen before the data starts and never appear. | Dashboards | stays |
| `dashboard.widget.caveats.movementCountsEventsNot` | Movement counts events, not devices - a SIM moving between handsets thirty times is thirty adds and thirty removes. | Dashboards | stays |
| `dashboard.widget.caveats.networkWideDailyMarts` | Network-wide: the daily marts have no vendor or device breakdown, so the dashboard’s filters do not apply. | Dashboards | stays |
| `dashboard.widget.caveats.observedNotProvenLevel` | Observed, not proven: a level states how strong the evidence is, never that anyone did anything. | Dashboards | stays |
| `dashboard.widget.caveats.onlyMalformedImeiIs` | Only a malformed IMEI is a genuine defect; the unknown-device sentinel is expected. | Dashboards | stays |
| `dashboard.widget.caveats.pairsAreOnePhone` | A phone’s two IMEIs count as one handset where the pair is known. | Dashboards | stays |
| `dashboard.widget.caveats.planningRunMayBeOlder` | A planning run is built while the import worker is idle, so it can be a few days behind the newest delivery. | Dashboards | stays |
| `dashboard.widget.caveats.runsOnlyWhenYou` | Runs only when you press Run; each run is audited and counts against the Explorer’s budget. | Dashboards | stays |
| `dashboard.widget.caveats.sameDayDefinitionChange` | Same-day definition: a change spanning midnight is not counted, so these are a floor, not a total. | Dashboards | stays |
| `dashboard.widget.caveats.secondSimLimit` | Second SIM: one slot in use means the other is empty or holds another operator’s SIM. The data cannot say which. | Dashboards | stays |
| `dashboard.widget.caveats.setAsideFeedListed` | Set aside: the feed listed one of the number’s SIMs under several numbers that day. | Dashboards | stays |
| `dashboard.widget.caveats.subscribersOverlapAcrossVendors` | Subscribers overlap across vendors: someone with two handsets is counted under both. | Dashboards | stays |
| `dashboard.widget.caveats.thresholdOverrideIsFor` | A threshold override is for this widget only; the configured threshold never changes from here. | Dashboards | stays |
| `dashboard.widget.caveats.valuesUnderRulesStorage` | Values under the rule’s storage floor are not stored and do not appear. | Dashboards | stays |
| `dashboard.widget.caveats.weekOrMonthShows` | A week or month shows its last delivered day, never a sum of days. | Dashboards | stays |
| `dashboard.widget.caveats.whatIsTypedIs` | What is typed is never saved with the dashboard. A number, SIM or handset is never put in a URL; a TAC opens its device page, whose address names the model. | Dashboards | stays |
| `dashboard.widget.help.dataQualityListsWhat` | Data quality lists what crossed only through feed defects. Not offered by all-time rules. | Dashboards | stays |
| `dashboard.widget.help.emptyUsesConfiguredThreshold` | Empty uses the configured threshold. Must not ask for values below the rule’s storage floor. | Dashboards | stays |
| `dashboard.widget.help.forEventLogCounted` | For the event log: counted back from its last day each time it runs. Empty when the query has its own date condition. | Dashboards | stays |
| `dashboard.widget.help.gsmaDeviceTypesExactly` | GSMA device types, exactly as named and separated by commas (e.g. Smartphone, Tablet). Empty for all. Not used by the per-number rule. | Dashboards | stays |
| `dashboard.widget.help.gsmaRowCountIn` | The GSMA row count in the note needs import.view; without it the sentence leaves the number out. | Dashboards | stays |
| `dashboard.widget.help.makesVendorWithFifty` | Makes a vendor with fifty million bindings comparable to one with fifty thousand. | Dashboards | stays |
| `dashboard.widget.help.recommendedForModels8` | Recommended for models: the unknown-device bucket is larger than any real model. | Dashboards | stays |
| `dashboard.widget.timeScopes.currentBindingsOrEvent` | Current bindings, or the event log over the last N days of data or a date condition. | Dashboards | stays |
| `dashboard.widget.timeScopes.dashboardsRangeAgainstBaseline` | The dashboard’s range against a baseline of the same length before it, or fixed dates. | Dashboards | stays |
| `dashboard.widget.timeScopes.everyChangeSinceStart` | Every change since the first daily file, up to the newest planning run. | Dashboards | stays |
| `dashboard.widget.timeScopes.everyDeliveredDayIn` | Every delivered day in the dashboard’s range; a missing day is a gap. | Dashboards | stays |
| `dashboard.widget.timeScopes.firstSeenWithinDashboards` | First seen within the dashboard’s date range, counted back from the arrivals’ last day. | Dashboards | stays |
| `dashboard.widget.timeScopes.movementDashboardsRangeShare` | Movement: the dashboard’s range. Share: the latest delivery. Growth: the first delivery against the latest. | Dashboards | stays |
| `dashboard.widget.timeScopes.publishedRiskRunEach` | The published risk run: each rule’s own window, ending at its as-of day - not the dashboard’s date range. | Dashboards | stays |
| `dashboard.widget.units.bindingsNumberSimHandset` | File events per binding (number, SIM and handset). | Dashboards | shortened |
| `dashboard.widget.units.bindingsNumberSimHandsetFour` | Bindings (number + SIM + handset); the five sum to the active rows. | Dashboards | stays |
| `dashboard.widget.units.metricsOwnAddOr` | The metric’s own: add or remove events, numbers changing SIM or handset, or active bindings. | Dashboards | stays |
| `dashboard.widget.units.metricsOwnUnitBindings` | The metric’s own unit: bindings, or estimated subscribers, SIM cards or handsets, or a share of bindings. | Dashboards | stays |
| `fewSims.help` | More than 20 handsets for each SIM that held them: a few devices that change their IMEI, not people buying a new model. | Devices | moved to the tip on the box for them |
| `fewSims.leftOut` | {n} model seen on only a few SIMs is left out. \| {n} models seen on only a few SIMs are left out. | Devices | stays |
| `fileMeasures.found` | {n} of {total} days is flagged. \| {n} of {total} days are flagged. | Data quality | stays |
| `fileMeasures.rule` | A day is flagged when it is far outside its usual range, above or below. | Data quality | stays |
| `fileMeasures.subtitle` | Usual is the middle value of the {n} file before it. \| Usual is the middle value of the {n} files before it. | Data quality | stays |
| `filterBar.limit` | An export holds at most 10,000. Narrow the filters or the period. | Filterbar | stays |
| `identifierExports.asked` | {n} row, asked for by {person}: “{why}” \| {n} rows, asked for by {person}: “{why}” | Identifier exports | stays |
| `identifierExports.atOnce` | It downloads at once and leaves {n} row for today. \| It downloads at once and leaves {n} rows for today. | Identifier exports | stays |
| `identifierExports.over` | This is more than the {n} row left for today, so a second person approves it first. \| This is more than the {n} rows left for today, so a second person approves it first. | Identifier exports | stays |
| `identifierExports.pageHelp` | Every file that names numbers, SIMs or handsets: what it held, who asked for it and why, who approved it, and how often it was downloaded. | Identifier exports | moved to the page name tip |
| `identifierExports.recorded` | The file names {kinds}. Your reason is kept in the audit log and shown to whoever approves it. | Identifier exports | stays |
| `identifierExports.rule` | You may take out {n} row a day; {taken} used today. More than that, and every campaign list, needs a second person. \| You may take out {n} rows a day; {taken} used today. More than that, and every campaign list, needs a second person. | Identifier exports | stays |
| `identifierExports.unread` | Your allowance could not be read. It is checked when you export. | Identifier exports | stays |
| `identifierExports.valid` | An approved file can be downloaded for {n} hour. \| An approved file can be downloaded for {n} hours. | Identifier exports | stays |
| `imeiPairs.help` | Two IMEIs of one model on one number, as far apart as the maker puts the two radios of a phone. The rule is learned from the data, and each pair names its own. | Explorer | moved to the tip on the card’s title |
| `imeiPairs.limits` | A second IMEI that was never used on this network cannot be shown. | Explorer | stays |
| `imeiPairs.rule.general` | A pattern many models share. Nothing is learned for this model yet. | Explorer | stays |
| `imeiPairs.rule.iphone` | Two IMEIs of one iPhone model on one number. That is one phone in about 95 of 100 cases. | Explorer | stays |
| `imeiPairs.seenOn` | Seen on {n} phone of this model. \| Seen on {n} phones of this model. | Explorer | stays |
| `importGate.behind` | {n} later day waits behind it \| {n} later days wait behind it | Imports | stays |
| `importGate.behindLong` | {n} later day waits too, because days enter in order. \| {n} later days wait too, because days enter in order. | Imports | stays |
| `importGate.refuseEffect` | Nothing of it is imported, and the day stays missing until a good file arrives. Your name and reason are recorded. | Imports | stays |
| `importGate.releaseEffect` | It goes back into the queue and is imported as it is. Your name and reason are recorded. | Imports | stays |
| `importGate.subtitle` | Usual is the middle value of the {n} file before it. \| Usual is the middle value of the {n} files before it. | Imports | stays |
| `importGate.waiting` | {n} file waits for a decision. \| {n} files wait for a decision. | Imports | stays |
| `lifecyclePairs.counted` | A phone’s two IMEIs count as one handset, on the {n} model whose pairs are known. \| A phone’s two IMEIs count as one handset, on the {n} models whose pairs are known. | Network planning | stays |
| `lifecyclePairs.notYet` | In this delivery, a SIM moved to the other slot of the same phone still counts as a change. The next run counts it as one phone. | Network planning | stays |
| `notes.description` | Everyone who sees a chart by day sees these notes. Never write a subscriber’s number. | Shared charts | stays |
| `notifications.help` | Choose what the bell tells you about. Only what your permissions let you see is offered. | Notifications | moved to the page name tip |
| `notifications.kinds.exportWaiting.when` | A colleague asks for a file of identifiers that needs a second person. | Notifications | stays |
| `notifications.kinds.feedLate.when` | The newest day is more than 45 days old. Repeated each week it lasts. | Notifications | stays |
| `notifications.kinds.importHeld.when` | It does not look like the files before it, so nothing of it is imported yet. | Notifications | stays |
| `notifications.kinds.riskReady.when` | A new risk run is published, with the number of new entries. | Notifications | stays |
| `notifications.text.exportWaiting` | {person} asks for a file of {n} row and needs a second person. \| {person} asks for a file of {n} rows and needs a second person. | Notifications | stays |
| `notifications.text.feedLate` | The newest day in the data is {day}, {n} day ago. \| The newest day in the data is {day}, {n} days ago. | Notifications | stays |
| `notifications.text.importHeld` | {file} waits for a decision: it does not look like the files before it. | Notifications | stays |
| `notifications.text.riskReady` | Risk signals are ready for {day}, with {n} new entry. \| Risk signals are ready for {day}, with {n} new entries. | Notifications | stays |
| `phrases.devices2` | An IMEI — one handset. Its first 8 digits are its model. | Devices | stays |
| `phrases.devices3` | An IMSI — one SIM. Shows the handsets it has been in. | Devices | stays |
| `phrases.devices4` | 15 digits, so it is read as an IMSI — though every IMSI here starts {prefix}. | Devices | stays |
| `phrases.iccidNote` | Derived from the IMSI by the operator's numbering; the feed carries no ICCID. | Lookup | stays |
| `phrases.imsi2` | Every IMSI here starts {prefix}, so {n} digits matches the whole network. Enter at least {min}. | Lookup | stays |
| `phrases.modelsWriting` | First appearances are still being written ({written} of {total} days); run {command}. | Shared | stays |
| `phrases.olderDelivery` | This delivery's run was built before every number's models were kept: a list narrowed by vendor, model or device type is kept for its exposed, LTE-M / NB-IoT-only and not-assessable classes only. Clear the filter, or choose a newer delivery. | Shared | stays |
| `phrases.riskFloorProblem` | {setting} is {value}, below the storage floor {floor}: values between them are not stored. | Risk | stays |
| `phrases.versioning` | /api/integration/v1. A change that would break a caller becomes v2 beside it; v1 does not change under anyone. | Shared | moved to the Connecting a system article (W10) |
| `phrases.waitingDate` | {n} uploaded file waits for its date. \| {n} uploaded files wait for their dates. | Shared | stays |
| `planningCards.slots` | Numbers, by the SIM slots of the phone our SIMs are in | Dashboards | stays |
| `qualityCategories.invalid_imei.meaning` | The IMEI is neither 14 digits nor the '000000' sentinel - cut short, padded or not numeric. | Data quality | stays |
| `qualityCategories.missing_imei.meaning` | The handset's identity is the feed's '000000': the network did not know the device. Stored, and left out of every count. | Data quality | stays |
| `qualityCategories.orphan_remove.meaning` | The feed removed the binding when it did not hold it: a remove with no add before it, outside the initial dump. | Data quality | stays |
| `qualityCategories.redundant_add.meaning` | The feed added the binding when it already held it: an add with no remove since the last add. | Data quality | stays |
| `qualityCategories.shifted_imei.meaning` | The 15 September shape: the first digit dropped and a 0 added, so the TAC is not a real one. | Data quality | stays |
| `qualityCategories.still_held.meaning` | The binding's last event is an add, or it came from the initial dump and was never removed. | Data quality | stays |
| `qualityCategories.unknown_tac.meaning` | A well-formed IMEI whose TAC the active GSMA version does not know. Shifted IMEIs are not counted here. | Data quality | stays |
| `qualityCategories.untouched_since_dump.meaning` | Not yet removed, and no daily file has mentioned it: held since before 2026-01-26. | Data quality | stays |
| `risk.threshold.belowFloor` | Values below {floor} are not stored, so a threshold under {least} cannot be listed. The Explorer can count smaller values from the history. | Risk | stays |
| `risk.threshold.notCalibrated` | This rule is not calibrated, so nothing is judged at its configured threshold. | Risk | stays |
| `riskHeading.error` | The list could not be loaded. The figures above are not affected. | Risk | stays |
| `riskLists.heldLong` | The list is more than a fifth longer than in the reference month, so every entry stays an anomaly. | Risk | stays |
| `riskLists.rule` | An entry with none of its evidence set aside is a risk signal; with any of it set aside, it stays an anomaly. A list more than a fifth longer than in the reference month is held at anomaly as a whole. | Risk | stays |
| `screens.audit.appendOnlySignInsAdministrativeChangesImports` | Append-only. Sign-ins, administrative changes, imports and every refused request. | audit | moved to the page name tip (W5) |
| `screens.audit.intact` | The {n} entry still matches its seal, checked {when}. \| Every one of {n} entries still matches its seal, checked {when}. | Monitoring / Audit log | stays |
| `screens.audit.subscriberNumbersAreNeverRecordedHereA` | Subscriber numbers are never recorded here. A lookup is audited as who, when and how many results — an audit log full of MSISDNs would be a second copy of the data it exists to protect. | Monitoring / Audit log | stays |
| `screens.audit.theServerChecksTheChainWithinA` | The server checks the chain within a minute of starting, and hourly after that. | Monitoring / Audit log | stays |
| `screens.audit.thisServerHasNoKeySoEntries` | This server has no key, so entries are kept append-only but not chained. | Monitoring / Audit log | stays |
| `screens.audit.verifyCopy` | Checked {when}. Compare with the copy in the SIEM, which has every entry with its seal. | Monitoring / Audit log | stays |
| `screens.devices.aDateRangeExcludesEveryBindingThe` | A date range excludes every binding the daily feed has never mentioned, which is most of the tail. | Devices | stays |
| `screens.devices.bulkPermission` | Listing the IMEIs, SIMs and numbers bound to this model needs the {permission} permission. It is separate from the per-handset lookup because it is bulk: this model covers {n} handset. \| Listing the IMEIs, SIMs and numbers bound to this model needs the {permission} permission. It is separate from the per-handset lookup because it is bulk: this model covers {n} handsets. | Devices | stays |
| `screens.devices.coveredBindings` | {mapped} of {total} TACs · {matched} of {bindings} binding \| {mapped} of {total} TACs · {matched} of {bindings} bindings | Devices | stays |
| `screens.devices.deviceModelsTheDailyFilesNamedFor` | First seen is the day a daily file first named a handset of this model, independent of the model’s launch date. Network age counts days since that observation and says nothing about the age of an individual handset. | Devices | shortened and moved to the page name tip (W5) |
| `screens.devices.dumpAge` | Seen in the initial dump, before the first daily file: network age {age}. | Devices | stays |
| `screens.devices.earlyModels` | The first weeks after {day} are mostly models the initial dump's month happened to miss, not new arrivals. From September, TACs not in GSMA include no shifted IMEIs: only countable IMEIs are counted. | Devices | stays |
| `screens.devices.estimatedCounts` | Handset, SIM and number counts are estimated, to about 0.5%. Handsets sit below bindings whenever a handset carries more than one SIM. | Devices | stays |
| `screens.devices.everyDeviceModelOnTheNetworkBy` | Every device model on the network, by name or by any identifier. | Devices | moved to the page name tip (W5) |
| `screens.devices.imagesProposedByTheSourcingToolAnd` | Images proposed by the sourcing tool and the curated package. Nothing here is live until you approve it. | Devices | moved to the page name tip (W5) |
| `screens.devices.modelArrivals` | {n} model first seen between {from} and {to}. Handsets and SIMs now come from the latest delivery's device figures and are estimates; a model with none yet has not reached a delivery's figures. \| {n} models first seen between {from} and {to}. Handsets and SIMs now come from the latest delivery's device figures and are estimates; a model with none yet has not reached a delivery's figures. | Devices | stays |
| `screens.devices.modelDefinition` | A device is a {model}, identified by its 8-digit TAC. Handset, SIM and number counts are HyperLogLog estimates at roughly 0.5% error — the same estimator the dashboard uses, so the two cannot disagree about one population. Handsets sit below bindings whenever a handset carries more than one SIM. | Devices | shortened to `screens.devices.estimatedCounts`; the definition moved to the Devices article (W10) |
| `screens.devices.movementEvents` | These are {events}. One SIM moving between two handsets of this model contributes one add and one remove and changes the population by nothing. The population figures are above. | Devices | stays |
| `screens.devices.networkAgeIsTimeInThisData` | Network age is time in this data, not the age of any handset. | Devices | stays |
| `screens.devices.noDailyFileChangedABindingOf` | No daily file changed a binding of this model in this range. | Devices | stays |
| `screens.devices.noDailyFileHasEverNamedA` | No daily file has ever named a binding of this model. It is present because the initial dump listed it. | Devices | stays |
| `screens.devices.noDailyFileHasEverNamedA2` | No daily file has ever named a binding of this model. It is here because the initial dump listed it. | Devices | moved to the tip on “dump only” |
| `screens.devices.notStatedIsTheGSMARecordSaying` | “Not stated” is the GSMA record saying nothing, not the device saying no — it covers 94% of TACs for IMS emergency. VoLTE is absent because the dataset does not contain it. | Devices | stays |
| `screens.devices.nothingAwaitingReviewStageCandidatesWithThe` | Nothing awaiting review. Stage candidates with the sourcing tool or the package importer (--apply). | Devices | stays |
| `screens.devices.partialApproval` | Approved {approved}. {gone} was no longer awaiting review. \| Approved {approved}. {gone} were no longer awaiting review. | Devices | stays |
| `screens.devices.populationExplanation` | The whole active population fell over this span, so almost every model's absolute change is negative. The second figure is the one that says whether this model gained or lost {share}. | Devices | stays |
| `screens.devices.queryRows` | {rows} row examined. Served from an IMEI-ordered copy of current state, where this model is a contiguous range — the same filter on the primary table reads all 295 million rows. \| {rows} rows examined. Served from an IMEI-ordered copy of current state, where this model is a contiguous range — the same filter on the primary table reads all 295 million rows. | Devices | shortened: how the list is read moved to the Devices article (W10) |
| `screens.devices.redacted` | Identifiers are redacted because you do not have the {permission} permission. The complete values were never sent to this page. | Devices | stays |
| `screens.devices.replacesVerified` | {n} replaces a current image, {verified} of them verified. \| {n} replace a current image, {verified} of them verified. | Devices | stays |
| `screens.devices.reviewImages` | These were sourced automatically before there was any review step. They are being shown to users right now. {keep} records that you have checked one; {remove} takes that model back to the drawn placeholder. | Devices | stays |
| `screens.devices.thisIsBulkPersonalDataAndEvery` | This is bulk personal data and every request is recorded in the audit log with your name and the number of rows returned. It loads only when you ask for it. | Devices | stays |
| `screens.devices.thisModelHadNoBindingsAtThe` | This model had no bindings at the first delivery, so there is no change to measure or to compare with the network's. | Devices | stays |
| `screens.devices.unknownDetails` | This code appears in subscriber data but is {missing}, so there is no manufacturer or capability information for it. The population figures below are still exact. | Devices | stays |
| `screens.explorer.aDataQualityQuestionNotARisk` | A data-quality question, not a risk one: an unknown TAC is most often a new or grey-market model, or an IMEI the feed garbled. | Explorer | stays |
| `screens.explorer.aDateRangeIsRequiredAtThe` | A date range is required, at the top level. One day of the log is 11-13 million rows; a number, SIM or handset narrows it to a few thousand. Last 90 days: {v0} to {v1}. | Explorer | stays |
| `screens.explorer.aSIMReplacementIsOrdinarySeveralIn` | A SIM replacement is ordinary; several in a short time is worth a look, not a conclusion. | Explorer | stays |
| `screens.explorer.aSubscriberNumberIsDigitsOrWritten` | A subscriber number is {v0} digits, or written with 0, +98 or 0098 in front. | Explorer | stays |
| `screens.explorer.activeMeansTheFeedHasNotYet` | Active means the feed has not yet removed the binding, not that the SIM is in the handset today. | Explorer | stays |
| `screens.explorer.activeMeansTheFeedHasNotYet2` | Active means the feed has not yet removed the binding - not that the SIM is in the handset today. | Explorer | stays |
| `screens.explorer.anICCIDHereIsDigitsBeginning8998` | An ICCID here is {v0} digits, beginning 8998, with 000 in digits 9 to 11 - derived from the IMSI. | Explorer | stays |
| `screens.explorer.anIMEIIdentifiesOneRadioNotOne` | An IMEI identifies one radio, not one phone: a dual-SIM handset has two. Where it is known which two belong together, Relationships shows it. | Explorer | stays |
| `screens.explorer.anObservationNotAFindingASIM` | An observation, not a finding. A SIM with many IMEIs in one day can be the feed itself - 87,229 SIMs were above 2 on 2026-09-10 and 520,442 on 2026-09-26, after the feed changed on 2026-09-15 - a test or lab SIM, or a handset being re-flashed. Check the day on the dashboard, where days the feed looked wrong are shaded, before reading more into it. | Explorer | stays |
| `screens.explorer.askQuestionsOfCurrentBindingsAndThe` | Query current bindings and the dated event log within the cost limit the server checks before each run. The audit log records only field names and leaves out their values. | Explorer | shortened and moved to the page name tip (W5) |
| `screens.explorer.autoReadsTheTypeFromTheLength` | Auto reads the type from the length. Lookups are audited, and the value is sent in the request body, never in the URL. | Explorer | shortened: the lengths moved to the Explorer article (W10) |
| `screens.explorer.bindingsWhoseIMEIStartsWithATAC` | Bindings whose IMEI starts with a TAC that is not in the GSMA database. | Explorer | stays |
| `screens.explorer.budgetEstimate` | An estimated {rows} row to read of a {budget} budget \| An estimated {rows} rows to read of a {budget} budget | Explorer | stays |
| `screens.explorer.commonQuestionsReadyToFillInEach` | Common questions, ready to fill in. Each one opens in the builder, where you can see and change what it asks. | Explorer | stays below the Templates tab (W5) |
| `screens.explorer.daysSinceFirstSeenInThisData` | Days since first seen in this data. Not the age of the handset, SIM or number. | Explorer | moved to the tip on “network age” |
| `screens.explorer.digitsAnIMSIIsSoThisIs` | {v0} digits: an IMSI is {v1}, so this is shown for review. | Explorer | stays |
| `screens.explorer.eachDayTheFeedAddedOrRemoved` | Each day the feed added or removed a binding of this number. | Explorer | stays |
| `screens.explorer.eachDayTheFeedAddedOrRemoved2` | Each day the feed added or removed a binding of this SIM: its numbers and handsets over time. | Explorer | stays |
| `screens.explorer.eachDayTheFeedAddedOrRemoved3` | Each day the feed added or removed a binding of this IMEI: the SIMs that passed through it. | Explorer | stays |
| `screens.explorer.everySIMAndHandsetAPhoneNumber` | Every SIM and handset a phone number has been bound to, and which are still active. | Explorer | stays |
| `screens.explorer.findOneSubscriberNumberSIMOrHandset` | Find one subscriber number, SIM or handset, and see its details, what it is bound to and its history. | Explorer | moved to the page name tip (W5) |
| `screens.explorer.handsetsAreCountedByIMEIAndA` | Handsets are counted by IMEI, and a dual-SIM phone has two - so this is not a count of phones. | Explorer | stays |
| `screens.explorer.imeisOfOneModelThatHaveBeen` | IMEIs of one model that have been bound to more than a given number of SIMs. | Explorer | stays |
| `screens.explorer.maskedAccess` | Identifiers are masked: your account does not hold {permission}, so the server redacted them before sending. A masked value cannot be opened. | Explorer | stays |
| `screens.explorer.noDailyFileHasMentionedItOnly` | No daily file has mentioned it: only the initial dump listed it. | Explorer | moved to the tip on “dump only” |
| `screens.explorer.numbersInARangeThatHaveBeen` | Numbers in a range that have been bound to more than a given number of SIMs. | Explorer | stays |
| `screens.explorer.oneRowOfCountsEverAndStill` | One row of counts - ever, and still active - without listing any identifier. | Explorer | stays |
| `screens.explorer.reachable` | Paging reaches the first {reachable} of {total}. Narrow the query to see the rest - a shorter date range, a model, a number prefix. | Explorer | stays |
| `screens.explorer.savedDefinitionsPrivateToYouEachRuns` | Saved definitions, private to you. Each runs again, on today's data, when you open it. | Explorer | stays below the My queries tab (W5) |
| `screens.explorer.savesTheQueryNotItsResultsIt` | Saves the query, not its results: it runs again, on the data as it is then, each time you open it. Only you can see it. | Explorer | stays |
| `screens.explorer.shopsRepairBenchesAndSharedPhonesAll` | {v0} Shops, repair benches and shared phones all put many SIMs through one handset. | Explorer | stays |
| `screens.explorer.simsWhoseBindingsOnOneDayOf` | SIMs whose bindings on one day of the feed named more than a given number of IMEIs. | Explorer | stays |
| `screens.explorer.theLatestDayInTheEventLog` | The latest day in the event log. Every answer here is as of this day. | Explorer | removed from the advanced view, the header and Reading the numbers explain the latest day (W5) |
| `screens.explorer.thisFeedCarriesIMEIsAsDigitsWithout` | This feed carries IMEIs as {v0} digits, without the check digit. Leave off the last digit. | Explorer | stays |
| `screens.explorer.timing` | {ms} ms · {rows} row read \| {ms} ms · {rows} rows read | Explorer | stays |
| `screens.explorer.unrecognisedLength` | {digits} digit does not say what it is: a number is {number}, a handset {handset}, a SIM {sim}. To search SIMs by the start of their IMSI, choose IMSI. \| {digits} digits do not say what it is: a number is {number}, a handset {handset}, a SIM {sim}. To search SIMs by the start of their IMSI, choose IMSI. | Explorer | stays |
| `screens.help.aDailyFileSDayIsIn` | A daily file's day is in its name and nowhere else, and a wrong day would be believed by every figure after it. So a name is read only where it can mean one date. These are read: | Help | moved to the Importing files article (W10) |
| `screens.help.aDualSIMPhoneHasTwoIMEIs` | A dual-SIM phone has two IMEIs, one for each radio, and handsets are counted by IMEI - so it counts as two. Nothing in the files says which two IMEIs belong to one phone. The Explorer's relationships view shows them as a pair when the same number has been seen on both and the makers' numbering links them: Xiaomi and Redmi give the second IMEI the next serial in the same TAC; Samsung gives it a twin TAC, one hundred higher, with the same serial. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.aFileTooLargeToSendOver` | A file too large to send over a slow connection can be carried to the server and handed over there - the same formats, the same checks, the same queue: | Help | moved to the Importing files article (W10) |
| `screens.help.aNumberWhoseSIMMovedToA` | A number whose SIM moved to a new phone is one subscriber with two bindings in its history; a phone used with one SIM and then another is one handset in two bindings. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.aTACThatIsOnlyMissingFrom` | A TAC that is only missing from the GSMA catalogue is a real handset whose model is not known yet. It is counted, under an unknown model. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.archiveContents` | From an archive, only {csv} files are taken. Anything else in it - a readme, what a packing program adds - is listed as left out, with the reason. | Help | moved to the Importing files article (W10) |
| `screens.help.archiveDate` | {archiveName} when the file is the only one in it. GSMA sends {packageName} holding {file}: the catalogue is dated 9 November 2026 from the archive. | Help | moved to the Importing files article (W10) |
| `screens.help.archiveRule` | An archive is taken {whole}: if one file in it is damaged, none is kept. Send it again once it is whole. | Help | moved to the Importing files article (W10) |
| `screens.help.bindingDefinition` | {binding} is a number, a SIM and a handset seen together - an MSISDN, an IMSI and an IMEI. It is what the daily files add and remove, and what PI keeps. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.csvZIPRAROrGZAndHow` | CSV, ZIP, RAR or GZ - and how a file gets its date. | Help | moved to the summary of the Importing files article (W10) |
| `screens.help.dateOption` | {flag} gives the date of a file whose name does not say it. | Help | moved to the Importing files article (W10) |
| `screens.help.deduplication` | {kept} So the same file sent bare and sent packed is one file, imported once: the second time it says {duplicate}. | Help | moved to the Importing files article (W10) |
| `screens.help.estimation` | Counts of distinct subscribers or handsets on the dashboards are estimates, accurate to about half a per cent, and labelled {estimated}. Counting tens of millions of distinct values exactly on every page would cost far more than the figure's last digits are worth. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.everyFigureInPICountsOneOf` | Each page says which of the three units it counts. A brand can have three different correct figures because each answers a different question. | Help | shortened and moved to the page name tip (W5) |
| `screens.help.everyRequestCarriesAuthorizationBearerAndThe` | Every request carries Authorization: Bearer and the token. What it may read is what its scopes allow; anything else is refused, and the refusal is recorded. | Help | moved to the Connecting a system article (W10) |
| `screens.help.fileFormats` | A CSV, or a CSV packed as {zip}, {rar} or {gz}. What a file is, is told from its contents, not its name: a ZIP called {csvName} is unpacked, and a CSV called {zipName} is read as the CSV it is. | Help | moved to the Importing files article (W10) |
| `screens.help.gsmaUpload` | Upload GSMA's file as it arrives, {extension} and all. It is loaded as a new version, compared with the active one, and labelled by its date. Nothing on any page changes until an administrator activates it, on the Import Center, after reading what it would change. | Help | moved to the Importing files article (W10) |
| `screens.help.howASystemIsGivenAccessGets` | How a system is given access, gets a token and calls PI. | Help | moved to the summary of the Connecting a system article (W10) |
| `screens.help.inSettingsAPIClientsSomeoneWithThe` | In Settings &gt; API clients, someone with the integration permission gives the system a client id and the scopes it may use. PI issues its secret and shows it once; it goes straight into the system's own secret store. | Help | moved to the Connecting a system article (W10) |
| `screens.help.itIsStoredSoNothingHasTo` | It is stored, so nothing has to be sent again, and it has no import yet. It is listed at the top of the Import Center: where its name can mean two dates they are two buttons, and where it has none you type the date. Choosing one imports it from the stored copy. Each import's page says what its date is and who gave it - its name, its archive's name, or a person. | Help | moved to the Importing files article (W10) |
| `screens.help.label600RequestsAMinuteForEachSystem` | 600 requests a minute for each system, then 429 with Retry-After; 30 token requests a minute from one address; up to 50 identifiers in one batch. | Help | moved to the Connecting a system article (W10) |
| `screens.help.newestDay` | On pages with figures, the header shows {dateLabel} followed by the newest day imported. Figures describe the network as of that day, not as of today. A day missing from the files is listed on the Import Center. | Help | stays in Reading the numbers, now names the page header (W5) |
| `screens.help.noDateAfterTomorrowIsTakenFrom` | No date after tomorrow is taken, from a name or from a person. | Help | moved to the Importing files article (W10) |
| `screens.help.noDateUnlessItIsTheOnly` | No date - unless it is the only file of an archive whose name has one. | Help | moved to the Importing files article (W10) |
| `screens.help.numbersSIMsAndHandsetsTravelInRequest` | Numbers, SIMs and handsets travel in request bodies, never in URLs, so they never land in an address bar or a log line. Every read that names one is a POST. | Help | moved to the Connecting a system article (W10) |
| `screens.help.otherSystemsOfTheSIMAndESIM` | CRM, BI and network quality tools use the PI integration API to read which number, SIM and handset go together, what changed and how reliable the data is. Page sign-ins work only on these pages and system tokens work only in the API. | Help | shortened and moved to the page name tip (W5) |
| `screens.help.problemDocumentsRFC7807WithEachRefused` | Problem documents (RFC 7807), with each refused field named under errors. Every answer carries X-Correlation-Id: quote it when something needs looking into. | Help | moved to the Connecting a system article (W10) |
| `screens.help.publishedVersion` | {title}, version {version} - read from the document the server publishes, so it is the API as it runs. | Help | stays |
| `screens.help.readsAreSafeToRepeatADeclared` | Reads are safe to repeat. A declared event is taken once for its event id. The event feed may deliver an event twice: tell them apart by id. | Help | moved to the Connecting a system article (W10) |
| `screens.help.refusedWithTheReasonAnArchiveWith` | Refused, with the reason: an archive with a password, one part of an archive split into several, an archive inside an archive, and 7z, tar, xz or bzip2. At most 100 files from one archive, 10 GB each and 20 GB in all. | Help | moved to the Importing files article (W10) |
| `screens.help.registration` | {settings} is where a system is registered, if you hold the integration permission. | Help | moved to the Connecting a system article (W10) |
| `screens.help.routesInReference` | {reference} lists every route: the scope it needs, what it takes, what it answers, and a request to start from. | Help | moved to the Connecting a system article (W10) |
| `screens.help.rowsWithoutHandsets` | A row with {noHandset} is kept and left out of every count: an IMEI of {marker}, an IMEI that is not fourteen digits, or fourteen digits no handset could carry - a zero TAC, a shifted IMEI, a reporting body GSMA never assigned. Such rows are shown on {quality}, and in the Explorer when a search names an IMEI or a TAC. | Help | moved to the Reading the numbers article (W10) |
| `screens.help.scopeRequirement` | A token with the scope {scopes} \| A token with the scopes {scopes} | Help | stays |
| `screens.help.variables` | The requests below use {server} for the server's address, {token} for a token, and {client} and {secret} for the system's own; anything in angle brackets is yours to fill in. | Help | stays |
| `screens.help.whereToImport` | Files are brought in on the {center}: drop them on the daily subscriber changes or the GSMA TAC database, or choose them. Several can go at once; they upload one after another, and a broken connection resumes where it stopped. | Help | moved to the Importing files article (W10) |
| `screens.help.withItsClientIdAndSecretIt` | With its client id and secret it asks the token route for a bearer token (OAuth 2.0 client credentials). A token lasts fifteen minutes; the system asks again when it runs out. | Help | moved to the Connecting a system article (W10) |
| `screens.help.withoutIdentifiersRevealEveryIMSIICCIDIMEI` | Without identifiers.reveal, every IMSI, ICCID, IMEI and number in an answer is masked - all but the identifier the system sent. Each answer says which it is. | Help | moved to the Connecting a system article (W10) |
| `screens.imports.aFileIsIdentifiedByItsContent` | A file is identified by its content, never its name. This hash is what makes a re-upload detectable. | Imports | stays |
| `screens.imports.aFileSDateIsReadFrom` | A file's date is read from its name. Where the name gives none, or can be read two ways, the file is stored and nothing is guessed. Say which date is its own, and it is imported from the stored copy: nothing has to be uploaded again. | Imports | stays |
| `screens.imports.activateVersion` | Activating {version} changes the manufacturer, model and capability shown for every device across the whole product. The version currently active becomes superseded and can be rolled back to from this list. | Imports | stays |
| `screens.imports.anUploadedGSMASnapshotNeverChangesThe` | An uploaded GSMA snapshot never changes the dashboard until it is activated here. | Imports | stays |
| `screens.imports.archiveSkipped` | Unpacked: {n} file - {summary}; {skipped} left out \| Unpacked: {n} files - {summary}; {skipped} left out | Imports | stays |
| `screens.imports.asGSMADeliversItRarAndAll` | As GSMA delivers it, .rar and all. Uploading does not change the dashboard: an administrator activates the version. | Imports | stays |
| `screens.imports.blockedCancelled` | {n} {source} file is waiting behind {day}, whose import was cancelled. \| {n} {source} files are waiting behind {day}, whose import was cancelled. | Imports | stays |
| `screens.imports.blockedFailed` | {n} {source} file is waiting behind {day}, whose import failed. \| {n} {source} files are waiting behind {day}, whose import failed. | Imports | stays |
| `screens.imports.checkDisk` | Check that the disk holding the uploaded files is connected. Nothing has failed: imports start again by themselves when it returns. | Imports | stays |
| `screens.imports.dailySubsDeviceSimInfoYYYYMM` | daily_subs_device_sim_info_YYYY-MM-DD.csv - the day is read from the name, however it writes the date. | Imports | stays |
| `screens.imports.dailySubscriberChangesAndGSMATACSnapshots` | The Import Center keeps daily subscriber changes and GSMA TAC files so you can import them again. Importing the same day again replaces its previous data. | Imports | shortened and moved to the page name tip (W5) |
| `screens.imports.diskQueued` | Check that the disk holding the uploaded files is connected. Nothing has failed: {n} queued job will start by itself when it returns. \| Check that the disk holding the uploaded files is connected. Nothing has failed: {n} queued jobs will start by themselves when it returns. | Imports | stays |
| `screens.imports.estimate` | {span} left, estimated from the last {n} import \| {span} left, estimated from the last {n} imports | Imports | stays |
| `screens.imports.filesRemaining` | {n} file · {size} left · {pace} \| {n} files · {size} left · {pace} | Imports | stays |
| `screens.imports.itHasNotStartedSoItSimply` | It has not started, so it simply will not run. The file stays stored and can be imported again later. | Imports | stays |
| `screens.imports.itStopsWithinAFewSecondsAnd` | It stops within a few seconds, and whatever it has loaded so far is removed. If this file is replacing a day that was already loaded, that day stays empty until a file for it is imported again. | Imports | stays |
| `screens.imports.noTimeEstimateYetItNeedsThis` | No time estimate yet: it needs this source's earlier imports to go by. | Imports | stays |
| `screens.imports.noWorkers` | {n} job queued, and no import worker is running. \| {n} jobs queued, and no import worker is running. | Imports | stays |
| `screens.imports.notQueued` | {n} uploaded file has no import. \| {n} uploaded files have no import. | Imports | stays |
| `screens.imports.onceStarted` | Once it starts: {span} (from the last {n} import) \| Once it starts: {span} (from the last {n} imports) | Imports | stays |
| `screens.imports.overdue` | Taking longer than usual: this stage usually takes {usual} (from the last {n} import). \| Taking longer than usual: this stage usually takes {usual} (from the last {n} imports). | Imports | stays |
| `screens.imports.overdueWithRemainder` | Taking longer than usual: this stage usually takes {usual} (from the last {n} import). After it, {span} more. \| Taking longer than usual: this stage usually takes {usual} (from the last {n} imports). After it, {span} more. | Imports | stays |
| `screens.imports.repeatDay` | The data of {date} is removed first, so that day is empty until the new import finishes. | Imports | stays |
| `screens.imports.repeatHistory` | The file is loaded again as a new import, and this one stays in the history. | Imports | stays |
| `screens.imports.resumeFiles` | Days of a source are imported in order, so that no day is applied over a gap. Open that day and choose {action}; the waiting files follow on their own. | Imports | stays |
| `screens.imports.severalFilesCanBeQueuedAtOnce` | Several files can be queued at once; they upload one after another, and a broken connection resumes where it stopped. | Imports | stays |
| `screens.imports.skippedArchive` | It is itself an archive: a packing inside a packing is not unpacked. | Imports | stays |
| `screens.imports.storedAmbiguous` | Stored, not queued yet. The date in {name} can be read two ways: {first} or {last}. It waits for someone to say which. | Imports | stays |
| `screens.imports.storedFuture` | Stored, not queued yet. The date in {name} has not happened yet, so it is not taken as the file's date. It waits for someone to give it. | Imports | stays |
| `screens.imports.storedMissing` | Stored, not queued yet. There is no date in the name {name}. It waits for someone to give it. | Imports | stays |
| `screens.imports.storedSeveral` | Stored, not queued yet. {name} holds more than one date ({dates}). It waits for someone to say which is its own. | Imports | stays |
| `screens.imports.tacReplaced` | {version} is now active, replacing {previous}. The dashboard is rebuilt with the new mapping as soon as the import worker is idle - about half an hour. | Imports | stays |
| `screens.imports.theArchiveItArrivedInOnlyThe` | The archive it arrived in. Only the file inside is kept, so the same file sent bare is recognised as this one. | Imports | stays |
| `screens.imports.theDateInItsNameCanBe` | The date in its name can be read two ways. Which is {v0}? | Imports | stays |
| `screens.imports.theDateInItsNameHasNot` | The date in its name has not happened yet, so it was not taken. What is {v0}? | Imports | stays |
| `screens.imports.theDateInThisNameCanBe` | The date in this name can be read two ways. You will be asked which when the upload finishes. | Imports | stays |
| `screens.imports.theDateInThisNameHasNot` | The date in this name has not happened yet. You will be asked for the file's date when the upload finishes. | Imports | stays |
| `screens.imports.theOriginalFileCouldNotBeRead` | The original file could not be read. It may have been deleted. | Imports | stays |
| `screens.imports.theUploadEndedBeforeTheFileReached` | The upload ended before the file reached the queue, so its day will not arrive by itself. The file is stored: queue it here, and nothing has to be uploaded again. | Imports | stays |
| `screens.imports.thereIsNoDateInThisName` | There is no date in this name. You will be asked for it when the upload finishes. | Imports | stays |
| `screens.imports.thisImportHasLoadedItsDataAnd` | This import has loaded its data and is folding it into the history and the dashboards, so it can no longer be cancelled: stopping now would leave them half-updated. Once it finishes, the file can be imported again. | Imports | stays |
| `screens.imports.thisImportIsRegisteringItsTACVersion` | This import is registering its TAC version, so it can no longer be cancelled. Once it finishes, the version waits for an administrator to activate it - or to leave it inactive. | Imports | stays |
| `screens.imports.thisImportIsTheOneCurrentlyIn` | This import is the one currently in effect for its business day. | Imports | moved to the tip on “In effect” |
| `screens.imports.thisNameHoldsMoreThanOneDate` | This name holds more than one date. You will be asked which is the file's when the upload finishes. | Imports | stays |
| `screens.imports.unusualChanges` | {n} TAC changed. A month's revision has been 1,000–1,650 — this is far outside that, so it is worth confirming this is the intended file before activating it. \| {n} TACs changed. A month's revision has been 1,000–1,650 — this is far outside that, so it is worth confirming this is the intended file before activating it. | Imports | stays |
| `screens.imports.workerHelp` | Nothing will be imported until one starts. In development the API hosts the worker itself, so this usually means the API was started with {setting}, or the worker process has stopped. Start one with: | Imports | stays |
| `screens.integration.aDeactivatedSystemCanObtainNoToken` | A deactivated system can obtain no token, and the tokens it holds stop working at once. | Integration | stays |
| `screens.integration.itGetsAClientIdAndA` | It gets a client id and a secret. The secret is shown once, when it is issued. | Integration | stays |
| `screens.integration.itsClientIdStaysAsItIs` | Its client id stays as it is: the system sends it with every request for a token. | Integration | stays |
| `screens.integration.noSystemIsRegisteredYetASystem` | No system is registered yet. A system calls the integration API with a client id and a secret issued here. | Integration | stays |
| `screens.integration.oneAddressOrNetworkALineEmpty` | One address or network a line. Empty: anywhere. From anywhere else it gets no token, and a token it holds is refused. | Integration | stays |
| `screens.integration.putItStraightIntoTheSystemS` | Put it straight into the system's own secret store. Not in a message, a ticket or a document: whoever holds it is that system, to PI. | Integration | stays |
| `screens.integration.shownThisOncePIKeepsOnlyA` | Shown this once. PI keeps only a hash of it, so it cannot be shown again: a lost secret is replaced, not recovered. | Integration | stays |
| `screens.integration.theCurrentSecretStopsWorkingNowAnd` | The current secret stops working now, and so does every token issued with it. The system can call nothing until it holds the new one. | Integration | stays |
| `screens.integration.theSystemsThatCallPISIntegration` | The systems that call PI's integration API, what each may ask for, and when it last did. | Integration | moved to the page name tip (W5) |
| `screens.integration.whoAskedForItAndWhatIt` | Who asked for it, and what it reads. The audit log names the client; this says why. | Integration | stays |
| `screens.integration.withNoScopeASystemCanObtain` | With no scope, a system can obtain a token and read nothing with it. | Integration | stays |
| `screens.lookup.aDateFilterExcludesBindingsNoDaily` | A date filter excludes bindings no daily file has ever mentioned — they have no change date at all, not a date outside the range. | Lookup | stays |
| `screens.lookup.bothChanged` | This SIM has been in {handsets} handsets and on {numbers} numbers. Both moving is unusual; the history below shows the order they happened in. | Lookup | stays |
| `screens.lookup.enterAnIMSIToSeeTheNumbers` | Enter an IMSI to see the numbers and handsets bound to that SIM. | Lookup | stays |
| `screens.lookup.eventCost` | {ms} ms · {n} row examined · the event log holds 1,049,379,693 rows across 133 days \| {ms} ms · {n} rows examined · the event log holds 1,049,379,693 rows across 133 days | Lookup | stays |
| `screens.lookup.evidence` | {limit} The feed records a binding — number, SIM, handset — and has no field saying which two IMEIs are one device. A pair is shown only where the data makes it provable: the two IMEIs sit at a position manufacturers use for a second radio, they are the same model, {both} the same phone number has been seen on both. | Lookup | moved to the Two IMEIs, one phone article; `imeiPairs.help` is the tip on the card’s title |
| `screens.lookup.imsiPrefix` | {digits} digits — a prefix covering up to {breadth} possible SIM. \| {digits} digits — a prefix covering up to {breadth} possible SIMs. | Lookup | stays |
| `screens.lookup.imsiStart` | Every IMSI here begins {prefix} — MCC 432, MNC 11 — so the first five digits narrow nothing. Enter at least {min}. | Lookup | stays |
| `screens.lookup.listedInTheInitialDump202512` | Listed in the initial dump (2025-12-27 to 2026-01-25) and never mentioned by a daily file since. Not confirmed, and not contradicted. | Lookup | moved to the tip on “from initial dump, unconfirmed” |
| `screens.lookup.maskedBindings` | SIM and handset identifiers are shown masked. Your account does not hold {permission}, so the server redacted them before sending. | Lookup | stays |
| `screens.lookup.maskedGraph` | Identifiers are shown masked. Your account does not hold {permission}, so the server redacted them before sending, and a masked identifier cannot be explored further. | Lookup | stays |
| `screens.lookup.maskedSearch` | Identifiers are shown masked. Your account does not hold {permission}, so the server redacted them before sending — the complete values are not in this page. | Lookup | stays |
| `screens.lookup.measuredOver295013916BindingsSearches` | Measured over 295,013,916 bindings. Searches are recorded in the audit log — who and how many results, never the IMSI itself. | Lookup | stays |
| `screens.lookup.noDailyFileHasEverMentionedThis` | No daily file has ever mentioned this binding. It exists because the initial dump listed it. | Lookup | moved to the tip on “dump only” |
| `screens.lookup.noDailyFileHasMentionedThisSIM` | No daily file has mentioned this SIM since the initial dump, so everything above rests on that dump alone — it has been neither confirmed nor contradicted. | Lookup | stays |
| `screens.lookup.oneNumberOneHandsetConfirmedByThe` | One number, one handset, confirmed by the daily feed. The ordinary case, and about 74% of the population. | Lookup | stays |
| `screens.lookup.pairCoverage` | The limit that remains is the feed itself. A handset's second radio appears only if a SIM of {network} network has used it, so a phone whose other slot holds another operator's SIM cannot be paired here at all. A handset with no pair shown is therefore {negative} shown to be single-SIM. Coverage will improve as probe data from other network nodes is added; until then the rule stays strict, because a wrong pairing is worse than a missing one — nobody re-checks a link that looks right. | Lookup | moved to the Two IMEIs, one phone article; `imeiPairs.limits` stays on the card |
| `screens.lookup.pairTypes` | Manufacturers do not allocate alike, and there are two schemes here. {adjacent} — Xiaomi and Redmi: measured on one Redmi Note 12S TAC, 4,760 pairs at distance 1 and {zero} at distances 2, 3 and 1000. {twin} — Samsung, where the GSMA database lists both TACs under one model name: measured on Galaxy A51, 3,290 pairs at that offset and zero at the others. | Lookup | moved to the Two IMEIs, one phone article; each pair names its own rule |
| `screens.lookup.renumberedOnly` | This SIM has carried {numbers} numbers. IMSI and MSISDN are 1:1 for 99.97% of the population, so this is one of the 0.03%. | Lookup | stays |
| `screens.lookup.searchCost` | {ms} ms · {rows} row examined \| {ms} ms · {rows} rows examined | Lookup | stays |
| `screens.lookup.seenAtSomePointBetweenAndThe` | Seen at some point between {v0} and {v1}: the initial dump is a month, not a moment | Lookup | moved to the tip on “initial dump” |
| `screens.lookup.sharedNumbers` | same model at a paired IMEI position, and {n} phone number seen on both \| same model at a paired IMEI position, and {n} phone numbers seen on both | Lookup | stays |
| `screens.lookup.showingTheMostRecent500EventsNarrow` | Showing the most recent 500 events. Narrow the date range to see the rest. | Lookup | stays |
| `screens.lookup.swappedOnly` | This SIM has been in {handsets} handsets — the SIM-swap signal. Note that the initial dump covers a 30-day window rather than an instant, so some of those handsets may have been in use during the same month rather than in sequence. | Lookup | stays |
| `screens.lookup.theSIMMayNotBeOnThis` | The SIM may not be on this network, or the filters may exclude it. | Lookup | stays |
| `screens.lookup.thisIdentifierHasMoreBindingsThanThe` | This identifier has more bindings than the server will return in one go, so the lists below are the first 500 and not the whole set. | Lookup | stays |
| `screens.lookup.twoIMEIsShownToBeTheTwo` | Two IMEIs shown to be the two radios of one dual-SIM phone. | Lookup | stays |
| `screens.lookup.unusualImsi` | {digits} digits — an IMSI is {length}. Shown for review: 28 rows in the dataset are 16 or 17 digits. | Lookup | stays |
| `screens.lookup.withheldSection` | Withheld: you do not have permission to see {section}. This is not an empty result. | Lookup | stays |
| `screens.planning.aModelIs5GOnlyWhenIts` | A model is 5G only when its record lists an NR band. SA is read from “5G-2Series”, NSA from options 3, 4 and 7 or an EN-DC combination - nothing is inferred from the bands alone. | Planning | moved to the Network planning article (W10) |
| `screens.planning.aNumberSClassIsDecidedBy` | A number's class is decided by all its active handsets at once. One handset with LTE or 5G makes it ready. | Planning | stays |
| `screens.planning.activeMeaning` | {active} means the operator's last event for the binding, up to this delivery, was an add. | Planning | stays |
| `screens.planning.ambiguousBand` | {n} number holds a model with a band entry the parser could not read. \| {n} numbers hold a model with a band entry the parser could not read. | Planning | stays |
| `screens.planning.approvalLimit` | Lists of more than {n} number need a second person's approval. \| Lists of more than {n} numbers need a second person's approval. | Planning | removed: `identifierExports.rule` says it, for every file |
| `screens.planning.approvalRequired` | A list of more than {n} number is approved by a second person before it can be downloaded. \| A list of more than {n} numbers is approved by a second person before it can be downloaded. | Planning | stays |
| `screens.planning.beforeEsim` | Before {date}, a row that names no handset counted too. A number with such a row beside a known handset was “{label}”. | Planning | stays |
| `screens.planning.beforeSunset` | Before {date}, a row that names no handset counted too. A number with such a row beside a 2G or 3G handset was in none of these classes. | Planning | stays |
| `screens.planning.campaignLimit` | Pages reach the first 10,000; the whole class, as a campaign list, is a request with a reason and a second person's approval. | Planning | stays |
| `screens.planning.changeCount` | {n} change of handset, counted once. \| {n} changes of handset, counted once each. | Planning | stays |
| `screens.planning.changeCountFiltered` | {n} change of handset from or to the models filtered, counted once. \| {n} changes of handset from or to the models filtered, counted once each. | Planning | stays |
| `screens.planning.changePeriod` | {n} change of handset from {from} to {to}, counted once. \| {n} changes of handset from {from} to {to}, counted once each. | Planning | stays |
| `screens.planning.changePeriodFiltered` | {n} change of handset from {from} to {to}, from or to the models filtered, counted once. \| {n} changes of handset from {from} to {to}, from or to the models filtered, counted once each. | Planning | stays |
| `screens.planning.changeRule` | A newer model is one with a later GSMA allocation date - the TAC's, not the model's release. Two handsets used side by side for more than 7 days are not a change. | Planning | stays |
| `screens.planning.countTerms` | {number} is an MSISDN; a {binding} is one number, one SIM and one handset together; a {handset} is an IMEI - a dual-SIM phone has two. | Planning | stays |
| `screens.planning.devicesAreDistinctIMEIsEstimatedSIMsCarried` | Devices are distinct IMEIs, estimated. SIMs carried counts, for each device active now, every SIM its bindings have had since the initial dump, from the binding history; shifted IMEIs are not counted as devices. | Planning | stays |
| `screens.planning.dumpSpells` | {n} handset was already on its number in the initial dump - when it arrived is unknown, so it is not a cohort. Changes since then: {changed}. \| {n} handsets were already on their numbers in the initial dump - when they arrived is unknown, so they are not a cohort. Changes since then: {changed}. | Planning | stays |
| `screens.planning.everyCampaignListIsApprovedByA` | Every campaign list is approved by a second person before it can be downloaded. | Planning | stays |
| `screens.planning.excludedNumbers` | {n} number with more than 20 handsets in its history is left out. \| {n} numbers with more than 20 handsets in their history are left out. | Planning | stays |
| `screens.planning.firstRun` | The first planning run is being built for delivery {delivery}: {done} of {total} parts written. The import worker builds it while idle. | Planning | stays |
| `screens.planning.handsetsAreDistinctIMEIsCountedWithHyperLogLog` | Handsets are distinct IMEIs counted with HyperLogLog (~0.5% error), so they are marked as estimated. | Planning | stays |
| `screens.planning.kaplanMeierAHandsetStillHeldOr` | Kaplan-Meier: a handset still held, or gone with no successor, counts only as long as it was followed | Planning | stays |
| `screens.planning.largestGroups` | The largest {shown} of {total} by active bindings, ordered by numbers. The CSV holds up to 500. | Planning | stays |
| `screens.planning.listsOfNumbersTakenOutOfThe` | The audit log records each campaign list request, its reason, the decision and every download. A second person must approve requests above the threshold and nobody may approve their own request. | Planning | removed: `identifierExports.pageHelp` is the page name tip |
| `screens.planning.maskedSize` | {n} number in this class, masked. \| {n} numbers in this class, masked. | Planning | stays |
| `screens.planning.meansNotYetObservableNobodyInThat` | — means not yet observable: nobody in that cohort has been followed so long. The feed is read as delivered: since 15 September 2026 its files carry shifted IMEIs (set aside here, see Data quality), so a handset hidden behind one ends its spell early and those months' changes are understated until corrected files are imported. | Planning | stays |
| `screens.planning.methodChange` | From {date} numbers are counted by a new method. That delivery was counted both ways: the new method puts {count} more numbers in “{label}”. The difference comes from the counting, not from the network. | Planning | stays |
| `screens.planning.methodGap` | From {date} numbers are counted by a new method. Compare only deliveries on the same side of the mark. | Planning | stays |
| `screens.planning.modelsCarryABandEntryNoRule` | {v0} models carry a band entry no rule recognises; they are kept as written, not guessed. | Planning | stays with the model counts (W5) |
| `screens.planning.moduleMakersQuectelSIMComFibocomAndOthers` | Module makers - Quectel, SIMCom, Fibocom and others - are the vendor here | Planning | stays |
| `screens.planning.modulesModemsDonglesRoutersIoTDevicesAnd` | Modules, modems, dongles, routers, IoT devices and vehicle units, by the GSMA device type | Planning | stays |
| `screens.planning.narrowedToNumbersHoldingSuchAHandset` | Narrowed to numbers holding such a handset: their class is still decided by all their handsets, and the figures are estimated. | Planning | stays |
| `screens.planning.neitherPhoneNorIoTCanBeSaid` | Neither phone nor IoT can be said of these: they are left out of both, not guessed. | Planning | stays |
| `screens.planning.newerDelivery` | The data now runs to {through}; these figures describe {asOf}. The next run is built while the import worker is idle. | Planning | stays |
| `screens.planning.noCampaignListsYetAskForOne` | No campaign lists yet. Ask for one from a class on the Planning page. | Planning | removed: `identifierExports.none` |
| `screens.planning.noPlanningRunIsPublishedYetThe` | No planning run is published yet. The import worker builds one while it is idle. | Planning | stays |
| `screens.planning.notStatedIsMostlyOlderHandsetsGSMA` | “Not stated” is mostly older handsets: GSMA records allocated before 2019 carry “00” in the eUICC fields, which says nothing - it is not read as “no eSIM”. | Planning | stays |
| `screens.planning.ntnScope` | Numbers holding such a model, estimated; a number holding two models is counted under each. Shares are of the {total} numbers holding a handset. Not classifiable - TACs the catalogue lacks: {bindings} bindings. | Planning | stays |
| `screens.planning.olderDelivery` | The figures of this delivery follow the counting method used before {date}. Do not compare them with later deliveries. | Planning | stays |
| `screens.planning.onePointPerDeliveryARunWas` | One point per delivery a run was built for; they begin with the first run. | Planning | stays |
| `screens.planning.perModelFromTheDashboardSOwn` | Per model, from the dashboard's own mart, under today's catalogue - bindings, not numbers. | Planning | stays |
| `screens.planning.perModelScope` | Per model: a number holding two models is counted under each, and numbers and handsets are estimated. Shares are of the {total} numbers holding a handset. | Planning | stays |
| `screens.planning.sameTACAndASerialOneApart` | Same TAC and a serial one apart, or a TAC 100 apart and the same serial, on the same number | Planning | moved to the tip on “Handsets assessed through their dual-SIM partner” |
| `screens.planning.shareBase` | Every share is of the numbers holding a handset at this delivery: {total}. | Planning | stays |
| `screens.planning.someoneHoldingTheApprovalPermissionDecidesYou` | Someone holding the approval permission decides; you will find it under Campaign lists. | Planning | removed: `identifierExports.over` and `identifierExports.told` |
| `screens.planning.theCohortsAreTheWholeNetworkS` | The cohorts are the whole network's only: a spell is not stored with its model. Clear the filter to see them. | Planning | stays |
| `screens.planning.theFirstReasonThatAppliesToEach` | The first reason that applies to each number. None of these is counted as exposed or ready. | Planning | stays |
| `screens.planning.theLifecycleFiguresAreKeptForThe` | The lifecycle figures are kept for the two newest runs only. Choose a current delivery. | Planning | stays |
| `screens.planning.theNumbersLeaveTheSystemAsA` | The numbers leave the system as a file. Your reason is recorded, shown to whoever approves, and kept in the audit log. | Planning | removed: `identifierExports.recorded` |
| `screens.planning.thePlanningTablesAreNotInstalledYet` | The planning tables are not installed yet (analytics migrations 029 and 030). | Planning | stays |
| `screens.planning.theTrendIsUnfilteredOnlyOlderRuns` | The trend is unfiltered only: older runs keep their totals, not their models. | Planning | stays |
| `screens.planning.timeToAChangeByTheMonth` | Time to a change, by the month a handset arrived on a number | Planning | stays |
| `screens.planning.validFor` | An approved list can be downloaded for {n} hour. \| An approved list can be downloaded for {n} hours. | Planning | removed: `identifierExports.valid` |
| `screens.planning.whatTheHandsetsOnTheNetworkCan` | Count numbers by handset capabilities to assess a 2G or 3G shutdown, bands, 5G modes, eSIM, satellite access and the IoT fleet. A capability missing from a GSMA record remains unknown. | Planning | shortened and moved to the page name tip (W5) |
| `screens.profile.aPasswordAloneWillThenSignYou` | A password alone will then sign you in. Your recovery codes stop working. | Profile | stays |
| `screens.profile.aRoleYouHoldRequiresItSo` | A role you hold requires it, so it cannot be turned off here. | Profile | stays |
| `screens.profile.aVerifiedCanBeUsedToReset` | A verified {v0} can be used to reset your password, so we ask for your password first. | Profile | stays |
| `screens.profile.aVerifiedContactCanReceiveACode` | A verified contact can receive a code if you forget your password. | Profile | stays |
| `screens.profile.askForACodeFromAnAuthenticator` | Ask for a code from an authenticator app as well as your password, so that a stolen password is not enough. | Profile | stays |
| `screens.profile.signOutOther` | Sign out the other device \| Sign out all {n} other devices | Profile | stays |
| `screens.profile.youAreRunningOutOfRecoveryCodes` | You are running out of recovery codes. Make new ones before you need them. | Profile | stays |
| `screens.profile.yourUsernameRolesAndPermissionsCanOnly` | Your username, roles and permissions can only be changed by an administrator. | Profile | stays |
| `screens.quality.aBindingCanBeInMoreThan` | A binding can be in more than one category: an IMSI and an IMEI can both be wrong. SIMs and IMEIs are estimated (about 0.5%); bindings and numbers are exact. | Quality | stays |
| `screens.quality.factsAboutTheFeedAndItsIdentifiers` | Facts about the feed and its identifiers, counted over all of the data: what is missing or malformed, what the feed's sequences contradict, and how long it holds a binding. Nothing here is evidence about a subscriber. | Quality | moved to the page name tip (W5) |
| `screens.quality.shortPeriods` | {share} of {total} period ended the day it began or the day after. That is how this feed behaves, so a short period is shown here and never flagged. \| {share} of {total} periods ended the day they began or the day after. That is how this feed behaves, so a short period is shown here and never flagged. | Quality | stays |
| `screens.quality.theFoldAppliesTheseAsTheFeed` | The fold applies these as the feed sent them - an add of a held binding changes nothing, a remove of one not held removes nothing - so they are counted, never treated as errors. | Quality | stays |
| `screens.quality.unusualDays` | {n} of {total} measured days was out of line. A day is flagged when a rate is above {multiplier}× the median of the reference days ({period}). \| {n} of {total} measured days were out of line. A day is flagged when a rate is above {multiplier}× the median of the reference days ({period}). | Quality | stays |
| `screens.risk.allSetAside` | No defect-share limit is set, so that share alone does not move an entity to data quality. | Risk | stays |
| `screens.risk.allTimeFromCurrentStateAtMost` | All time, from current state. At most an anomaly: it accumulates ordinary churn. | Risk | moved to the threshold tip (W9) |
| `screens.risk.dataWindow` | Window {period}, {days} of {total} days has data. \| Window {period}, {days} of {total} days have data. | Risk | moved to the threshold tip (W9) |
| `screens.risk.daysOfData` | {days} of {total} days has data \| {days} of {total} days have data | Risk | stays |
| `screens.risk.deviceTypesByBasis` | Listed at the configured threshold, by GSMA device type of the {basis}. Choose one to narrow the list to it. | Risk | stays |
| `screens.risk.distributionFloor` | Every stored entity by its count, as of {day}; values under {floor} are not stored. The shaded range is what the list holds. | Risk | stays |
| `screens.risk.flaggedCount` | {n} flagged day in this window \| {n} flagged days in this window | Risk | stays |
| `screens.risk.flaggedWindow` | {n} day in this window is flagged by the feed-quality monitor for {checks} ({period}). \| {n} of this window's days are flagged by the feed-quality monitor for {checks} ({period}). | Risk | moved to the flagged days tip (W9) |
| `screens.risk.floorLimit` | Values below {floor} are not stored, so a threshold under {threshold} cannot be listed here. The Explorer can count smaller values from the history. | Risk | removed: unused; `risk.threshold.belowFloor` says it (W10) |
| `screens.risk.linkedSignals` | Risk signals of two different kinds hold among this {kind} and the entities bound to it in the 30 days to {day}. Suspected, not proven. | Risk | stays |
| `screens.risk.listsByIdentifierWhichNeedsThePermission` | Lists {v0} by identifier, which needs the "{v1}" permission. | risk | removed with unauthorized tabs under R11 (W5) |
| `screens.risk.mostOfItsEvidenceWasSetAside` | Most of its evidence was set aside as feed defects, so it is not assessed as a risk. | Risk | stays |
| `screens.risk.noneAboveFloor` | Every measure is below its storage floor as of {day}: nothing out of line. | Risk | stays |
| `screens.risk.notBehaviourTheseEntitiesCrossTheThreshold` | Not behaviour: these entities cross the threshold only through rows that match known feed defects, or most of their evidence was set aside. | Risk | stays |
| `screens.risk.numbersSIMsAndIMEIsWhoseObservedChanges` | Numbers, SIMs and IMEIs whose observed changes are out of line, judged against thresholds cut from the measured data. | Risk | moved to the page name tip (W5) |
| `screens.risk.numbersWhoseSIMChangedByDayCounted` | Numbers whose SIM changed, by day: counted, and set aside because the feed listed one of their SIMs under several numbers. Shaded days were flagged by the feed-quality monitor. | Risk | stays |
| `screens.risk.numbersWhoseSIMChangedCountedAndSet` | Numbers whose SIM changed: counted, and set aside as feed defects. Shaded days were flagged by the feed-quality monitor. | Risk | stays |
| `screens.risk.observedNotProvenThisDataHasNo` | Observed, not proven. This data has no calls, traffic, location or time of day. “Not removed” means not yet removed by the feed, not that a SIM is in a handset today. | Risk | stays beside the risk figures (W5) |
| `screens.risk.published` | Published {v0} | risk | stays with the rule version below the figures (W5) |
| `screens.risk.screenedRows` | Rows matching those defects are set aside. An entry that loses any of its evidence this way stays an anomaly; an entry that loses none is a risk signal. | Risk | moved to the flagged days tip (W9) |
| `screens.risk.shareSetAside` | Above {share}% of an entity's adds set aside as feed defects, it is listed under data quality only. | Risk | stays |
| `screens.risk.thresholdSource` | Thresholds are set in the server's Risk configuration and recorded with their measurements in ADR-014. A value is out of line when it is more than its threshold. | Risk | moved to the Thresholds article (W10) |
| `screens.roles.aRoleIsANamedSetOf` | A role is a named set of permissions. Users receive the union of the roles they hold. | Roles | moved to the page name tip (W5) |
| `screens.roles.builtInCannotBeDeletedOrRenamed` | Built in. Cannot be deleted or renamed; its permissions can still be changed. | Roles | moved to the tip on “built-in” |
| `screens.roles.createOneWhenSeveralPeopleNeedThe` | Create one when several people need the same set. For a single exception, use a direct permission on that user instead. | Roles | stays |
| `screens.roles.everyAccountOnThisSystemMustSet` | Every account on this system must set up an authenticator app, whatever its roles. | Roles | stays |
| `screens.roles.everyChangeToThisRoleSPermissions` | Every change to this role's permissions is in the audit log, with what was added and what was removed. | Roles | stays |
| `screens.roles.membersMustSetUpAnAuthenticatorApp` | Members must set up an authenticator app before they can do anything else. | Roles | stays |
| `screens.roles.orphaned` | No role carries {permissions}. Only a direct permission on an individual user can grant that. | Roles | stays |
| `screens.roles.stillHeld` | {n} user still holds this role. Remove it from them first. \| {n} users still hold this role. Remove it from them first. | Roles | stays |
| `screens.roles.twoStepMembers` | The {n} member will have to set it up from their next page if they have not already done so. \| Each of the {n} members who has not set it up will be held back until they do, from their next page. | Roles | stays |
| `screens.roles.whatEveryRoleCanDoSideBy` | What every role can do, side by side. Edit a role from its own page. | Roles | moved to the page name tip (W5) |
| `screens.security.backupLate` | No good backup for more than {hours} hour. \| No good backup for more than {hours} hours. | Security | stays |
| `screens.security.eachIsReadBackInFullBefore` | Each is read back in full before it counts, and kept with its SHA-256. A restore needs an administrator's authenticator code (deploy/compose/backup/restore.sh). | Security | stays |
| `screens.security.forACollectorThatLostWhatIt` | For a collector that lost what it had. Every entry from this one on is sent again; the collector can drop repeats by their sequence number. Recorded in the audit log. | Security | stays |
| `screens.security.noCollectorIsConfiguredSoTheTrail` | No collector is configured, so the trail is kept here and written to the server's log, and sent nowhere else. Its address goes in the server's configuration (SQM_SYSLOG_HOST). | Security | stays |
| `screens.security.sessionLengthsApplyToSessionsStartedAfter` | Session lengths apply to sessions started after this; the lockout and idle sign-out, at once. Recorded in the audit log. | Security | stays |
| `screens.security.theAuditTrailAndWhereItGoes` | The audit trail and where it goes, the backups, and what the administrators were told. | Security | moved to the page name tip (W5) |
| `screens.timeline.anIMEIIsOneRadioNotOne` | An IMEI is one radio, not one phone: a dual-SIM handset has two. | Timeline | stays |
| `screens.timeline.differentState` | {n} binding ends differently by its events than in current state - usually a day part way through being imported. "Active" shows current state. \| {n} bindings end differently by their events than in current state - usually a day part way through being imported. "Active" shows current state. | Timeline | stays |
| `screens.timeline.heldByTheFeedActiveMeansNot` | Held by the feed - "active" means not yet removed, not that the SIM is in the handset today | Timeline | stays |
| `screens.timeline.initialDumpSeenAtSomePointIn` | Initial dump: seen at some point in the window, not necessarily throughout | Timeline | stays |
| `screens.timeline.masked` | Identifiers are masked: your account does not hold {permission}. A masked identifier cannot be opened. | Timeline | stays |
| `screens.timeline.multipleAdds` | Feed notes: {adds} adds of a binding already held - mostly the initial dump being a month rather than a moment - and {removes} remove of one not held. Marked amber on the bindings view; neither changes a binding's state. \| Feed notes: {adds} adds of a binding already held - mostly the initial dump being a month rather than a moment - and {removes} removes of one not held. Marked amber on the bindings view; neither changes a binding's state. | Timeline | stays |
| `screens.timeline.singleAdd` | Feed notes: {adds} add of a binding already held - mostly the initial dump being a month rather than a moment - and {removes} remove of one not held. Marked amber on the bindings view; neither changes a binding's state. \| Feed notes: {adds} add of a binding already held - mostly the initial dump being a month rather than a moment - and {removes} removes of one not held. Marked amber on the bindings view; neither changes a binding's state. | Timeline | stays |
| `screens.timeline.timelineCost` | Data through {day} · {ms} ms · {rows} row read \| Data through {day} · {ms} ms · {rows} rows read | Timeline | stays |
| `screens.timeline.truncated` | Showing the {n} most recently changed binding of more. \| Showing the {n} most recently changed bindings of more. | Timeline | stays |
| `screens.users.atLeast12CharactersGiveItTo` | At least 12 characters. Give it to them directly, not by message. | Users | stays |
| `screens.users.atLeast12CharactersTellItTo` | At least 12 characters. Tell it to them directly, not by message. | Users | stays |
| `screens.users.clickAPermissionToCycleItNo` | Click a permission to cycle it: no override → grant → deny → no override. Use overrides for exceptions; if several people need the same set, make a role instead. | Users | removed: an override is chosen directly since 1457387, so nothing cycles |
| `screens.users.forSomeoneWhoHasLostTheirAuthenticator` | For someone who has lost their authenticator and their recovery codes. They are signed out everywhere, and a password alone will sign them in until they set it up again. | Users | stays |
| `screens.users.grantCount` | {granted} of {total} granted · {overrides} direct override \| {granted} of {total} granted · {overrides} direct overrides | Users | stays |
| `screens.users.ifThatPersonLosesTheirPasswordOr` | If that person loses their password or authenticator, nobody here can let them back in: only a reset from the server's command line can. Give a second person the Administrator role. | Users | stays |
| `screens.users.leaveOnUnlessYouHaveAReason` | Leave on unless you have a reason not to. Until they change it, the account can reach nothing else. | Users | stays |
| `screens.users.noRoleAssignedThisAccountCanSign` | No role assigned. This account can sign in but will see nothing. | Users | stays |
| `screens.users.overrideGuidance` | Use overrides for exceptions. If several people need the same set, make a role instead. | Users | stays |
| `screens.users.signsThisUserOutEverywhereAndRequires` | Signs this user out everywhere and requires a change at their next sign-in. | Users | stays |
| `screens.users.theyAreSignedOutImmediatelyAndCannot` | They are signed out immediately and cannot sign in again until reactivated. | Users | stays |
| `screens.users.whoCanSignInAndWhatEach` | Who can sign in, and what each of them may do. | users | moved to the page name tip (W5) |
| `service.errorAFileOfARiskListNeedsBoth` | A file of a risk list needs both the "risk.view" and "data.export" permissions. | Shared API messages | stays |
| `service.errorAListOfNumbersNeedsTheLookupSubscriber` | A list of numbers needs the "lookup.subscriber" permission. The figures above it do not. | Shared API messages | stays |
| `service.errorANameOf1To100CharactersNotes` | A name of 1 to 100 characters, notes up to 1,000, and a query. | Shared API messages | stays |
| `service.errorAPhoneNumber10DigitsASIM15` | A phone number (10 digits), a SIM (15), a handset (14) or a TAC (8). | Shared API messages | stays |
| `service.errorAPhoneNumber10DigitsASIM15Alt` | A phone number (10 digits), a SIM (15) or a handset (14). | Shared API messages | stays |
| `service.errorARuleWhoseListNamesSIMsOrIMEIs` | A rule whose list names SIMs or IMEIs; numbers have no device type. | Shared API messages | stays |
| `service.errorAnAllTimeCountHasNoDataQuality` | An all-time count has no data-quality view: it has neither a raw count nor a share set aside. | Shared API messages | stays |
| `service.errorAnAnswerNowWouldSilentlyMissTheDays` | An answer now would silently miss the days not yet written. Retry later. | Shared API messages | stays |
| `service.errorEveryoneWhoSeesAChartByDay` | Everyone who sees a chart by day sees its notes. Leave out the number, the SIM or the handset. | Shared API messages | stays |
| `service.errorGiveTheFirstEntryToSendAgain1` | Give the first entry to send again: 1 sends the whole trail. | Shared API messages | stays |
| `service.errorHistoryNeedsACompleteIMSISearchByPrefix` | History needs a complete IMSI. Search by prefix first, then open one. | Shared API messages | stays |
| `service.errorItIsNotWhereItWasRecordedThe` | It is not where it was recorded: the disk holding the files may be away, or the file was deleted. | Shared API messages | stays |
| `service.errorListingEveryIdentifierBoundToADeviceModel` | Listing every identifier bound to a device model needs the "device.identifiers" permission. | Shared API messages | stays |
| `service.errorLowerCaseLettersDigitsAndHyphens3To` | Lower-case letters, digits and hyphens, 3 to 48, starting with a letter: "lodestone". | Shared API messages | stays |
| `service.errorNoRunOfAnEarlierDayIsKept` | No run of an earlier day is kept, so no entry can be called new yet. | Shared API messages | stays |
| `service.errorSayWhyTheFileIsNeeded` | Say why the file is needed: 10 to 1,000 characters. It is shown to whoever approves it and audited. | Shared API messages | stays |
| `service.errorSayWhyTheListIsNeeded10To` | Say why the list is needed: 10 to 1,000 characters. It is shown to the approver and audited. | Shared API messages | removed: `service.errorSayWhyTheFileIsNeeded` |
| `service.errorThatCodeIsNotRightOrItHas` | That code is not right, or it has expired. Ask for a new one. | Shared API messages | stays |
| `service.errorThatPlanningRunDoesNotHoldItsNumbers` | That planning run does not hold its numbers any more: only the two newest do. Ask from a current one. | Shared API messages | stays |
| `service.errorTheAnalyticsStoreCouldNotBeSwitchedTo` | The analytics store could not be switched to this version, so nothing was changed. The previously active version is still in effect. | Shared API messages | stays |
| `service.errorTheApprovalHasRunOut` | The approval has run out. Ask again: the rows are counted afresh. | Shared API messages | stays |
| `service.errorTheApprovalHasRunOutAskAgainThe` | The approval has run out. Ask again: the list is counted afresh. | Shared API messages | removed: `service.errorTheApprovalHasRunOut` |
| `service.errorTheBindingHistoryHasNotBeenDeployedOn` | The binding history has not been deployed on this server (analytics migration 022). | Shared API messages | stays |
| `service.errorTheImportHasLoadedItsDataAndIs` | The import has loaded its data and is folding it into the history and the dashboards. Stopping now would leave them half-updated, so it will finish; the file can be imported again afterwards. | Shared API messages | stays |
| `service.errorThePlanningRunThisListWasCountedOn` | The planning run this list was counted on no longer holds its numbers. Ask again from a current run. | Shared API messages | stays |
| `service.errorTheQueryTookLongerThanTheAPIWaits` | The query took longer than the API waits for one, and was stopped. Try again later or narrow the view; retrying at once will not be faster. | Shared API messages | stays |
| `service.errorTheStoredFileHasBeenDeletedOrIs` | The stored file has been deleted or is not where it was recorded, so this import cannot be run again. | Shared API messages | stays |
| `service.errorThisClientHasUsedItsRequestsForThis` | This client has used its requests for this minute. Retry after the time in Retry-After. | Shared API messages | stays |
| `service.errorThisFileNamesNobody` | This file names no number, SIM or handset, so it needs no reason. Export it from its own page. | Shared API messages | stays |
| `service.errorThisFileNamesSomebody` | This file names numbers, SIMs or handsets, so a reason is asked for first. Reload the page and export again. | Shared API messages | stays |
| `service.errorThisRuleHasNoCalibratedThresholdGiveOne` | This rule has no calibrated threshold. Give one with the request to list it. | Shared API messages | stays |
| `service.errorThisRunWasBuiltBeforeTheLifecycleMeasures` | This run was built before the lifecycle measures existed and holds none. Export from a run built since. | Shared API messages | stays |
| `service.errorTimelinesAreShownOnceEveryDayOfThe` | Timelines are shown once every day of the event log is in the history; until then one would silently miss the days not yet written. | Shared API messages | stays |
| `service.errorTwoStepSignInIsNotAvailableOn` | Two-step sign-in is not available on this system: Auth:TwoStep:SecretKey is not set. | Shared API messages | stays |
| `service.expired` | That sign-in has run out of time or attempts. Enter your password again. | Shared API messages | stays |
| `service.explorerGSMABrandOrTheManufacturerWhereTheBrand` | GSMA brand, or the manufacturer where the brand is not given. Empty when the TAC is not in the GSMA database. | Explorer | stays |
| `service.explorerGSMAMarketingNameEmptyWhenTheTACIs` | GSMA marketing name. Empty when the TAC is not in the GSMA database. | Explorer | stays |
| `service.explorerNotYetRemovedByTheFeedNotA` | Not yet removed by the feed. Not a claim that the SIM is in the handset now: 70.5% of bindings that ended lasted one day. | Explorer | stays |
| `service.explorerOneRowPerAddOrRemoveInA` | One row per add or remove in a daily file, dated. A date range is required. | Explorer | stays |
| `service.explorerOneRowPerNumberSIMHandsetCombinationEver` | One row per number + SIM + handset combination ever seen, and whether it is still active. | Explorer | stays |
| `service.explorerTheDayTheFeedLastAddedOrRemoved` | The day the feed last added or removed this binding. Empty when only the initial dump (2025-12-27 to 2026-01-25) listed it and no daily file has mentioned it since. | Explorer | stays |
| `service.explorerTheHandsetIdentityIMEI14DigitsADual` | The handset identity (IMEI, 14 digits). A dual-SIM phone has two, one per radio, and nothing in the feed says which two belong together - an IMEI is not a physical device. | Explorer | stays |
| `service.explorerTheSIMIdentityIMSIEveryIMSIHereBegins` | The SIM identity (IMSI). Every IMSI here begins 43211, so a prefix needs about ten digits to narrow anything. | Explorer | stays |
| `service.historyPassword` | That password is one of your last {n}. Choose one you have not used recently. | Shared API messages | stays |
| `service.incorrectCode` | That code is not right. Use the code showing now, or a recovery code. | Shared API messages | stays |
| `service.noBandsLTE` | Not configured for LTE: the operator's real band list is set as OperatorBands:Lte and OperatorBands:Nr. Until then no model is matched against the network; every band's population is shown as the catalogue states it. | Shared API messages | stays |
| `service.noBandsLTEorNR` | Not configured for LTE or NR: the operator's real band list is set as OperatorBands:Lte and OperatorBands:Nr. Until then no model is matched against the network; every band's population is shown as the catalogue states it. | Shared API messages | stays |
| `service.noBandsNR` | Not configured for NR: the operator's real band list is set as OperatorBands:Lte and OperatorBands:Nr. Until then no model is matched against the network; every band's population is shown as the catalogue states it. | Shared API messages | stays |
| `service.permissioncampaign_approveHelp` | Approve or reject another person's request for a file that names numbers, SIMs or handsets: every campaign list, and any other file over that person's daily allowance. Never one's own. | Shared API messages | stays |
| `service.permissioncampaign_exportHelp` | Request a list of the numbers in a planning class for a campaign, with a recorded reason, and download it once approved. Above the size threshold a second person must approve. Also needs lookup.subscriber. | Shared API messages | stays |
| `service.permissiondashboard_createHelp` | Create, duplicate and import dashboards of one's own. Grants no access to data: every widget still needs its own permission. | Shared API messages | stays |
| `service.permissiondashboard_editHelp` | Change the widgets and layout of one's own dashboards, and of dashboards shared with one as editor. | Shared API messages | stays |
| `service.permissiondashboard_manageHelp` | Edit, share and delete any person's dashboard. An administrator's override; it reaches no data. | Shared API messages | stays |
| `service.permissiondashboard_shareHelp` | Share one's own dashboards with users and roles as viewer or editor. Sharing never shares data: each person sees only what their own permissions allow. | Shared API messages | stays |
| `service.permissiondashboard_viewHelp` | See aggregate device population figures, vendor and model breakdowns, and change over time. | Shared API messages | stays |
| `service.permissiondata_exportHelp` | Download query results as a file. Every export is audited with its filter and row count. | Shared API messages | stays |
| `service.permissiondevice_identifiersHelp` | Page through every IMEI, IMSI and MSISDN bound to a device model. Bulk exposure: a popular model covers hundreds of thousands of subscribers. Audited on every request. | Shared API messages | stays |
| `service.permissiondevice_image_manageHelp` | Upload or replace the photograph shown on a device page. Device images are curated here; the GSMA TAC record contains no imagery. | Shared API messages | stays |
| `service.permissiondevice_viewHelp` | Open the Devices section: models, manufacturers, brands, capabilities and how many handsets of each are on the network. Contains no personal identifiers. | Shared API messages | stays |
| `service.permissionexplorer_queryHelp` | Compose and run queries across numbers, SIMs, handsets and models in the Explorer. Results that include identifiers also need the matching lookup permission. Every query is audited. | Shared API messages | stays |
| `service.permissionidentifier_revealHelp` | Without this, MSISDN, IMSI and IMEI are returned masked. The redaction happens on the server, so the complete value never reaches the browser. | Shared API messages | stays |
| `service.permissionimport_deleteHelp` | Remove an import and the analytics rows it produced. Irreversible without the original file. | Shared API messages | stays |
| `service.permissionimport_viewHelp` | Open the Import Center: job history, progress, quarantine samples and file previews. | Shared API messages | stays |
| `service.permissionintegration_manageHelp` | Register the systems that call the integration API (Lodestone, Tessera), choose their scopes, rotate their secrets and deactivate them. A client with inventory.read and identifiers.reveal can read every subscriber's SIM and handset. | Shared API messages | stays |
| `service.permissionlookup_imeiHelp` | Resolve one handset to the SIMs and numbers bound to it, now and historically. | Shared API messages | stays |
| `service.permissionlookup_imsiHelp` | Find the numbers and handsets bound to a SIM, by full IMSI or by a prefix of at least ten digits. | Shared API messages | stays |
| `service.permissionlookup_subscriberHelp` | Resolve an individual MSISDN to the SIMs and handsets bound to it. This exposes raw identifiers for a named person, and is withheld from Viewer deliberately. | Shared API messages | stays |
| `service.permissionnote_writeHelp` | Add a note to a day, and remove one’s own. Everyone who sees a chart by day sees its notes. | Shared API messages | stays |
| `service.permissionplanning_viewHelp` | See the planning views: 2G/3G sunset readiness, 5G and band readiness, eSIM readiness, handset lifecycle, the IoT fleet and satellite devices - counts of numbers, bindings and handsets by device capability. A page of numbers also needs lookup.subscriber. | Shared API messages | stays |
| `service.permissionrisk_viewHelp` | See the Risk signals page and the risk section of a number, SIM or handset: observed patterns judged against the configured thresholds. Lists that name individuals also need the matching lookup permission. Every list is audited. | Shared API messages | stays |
| `service.permissiontac_activateHelp` | Promote an uploaded TAC snapshot to ACTIVE. Changes manufacturer and model names on every screen in the system. | Shared API messages | stays |
| `service.permissionuser_manageHelp` | Create users, edit profiles, assign roles, grant or deny individual permissions, activate and deactivate accounts, reset passwords and revoke sessions. | Shared API messages | stays |
| `service.planAll` | No number, SIM, handset, TAC or model every row must match, so all of current state is read. Add one to read a small part of it. | Shared API messages | stays |
| `service.planDaily` | Read by number within each day of the range: the event log is sorted by phone number. | Shared API messages | stays |
| `service.planDailyPhone` | Read through the handset index within each day of the range; only the days' blocks that can hold it are opened. | Shared API messages | stays |
| `service.planDailySim` | Read through the SIM index within each day of the range; only the days' blocks that can hold it are opened. | Shared API messages | stays |
| `service.planEvery` | Every event in each day of the range is read. A number, SIM or handset reads only a small part of each day. | Shared API messages | stays |
| `service.planLimit` | To bring it within the limit: a number, SIM or handset, or a shorter date range. | Shared API messages | stays |
| `service.planNarrow` | To bring it within the limit: a number, SIM, handset, TAC or model every row must match - at the top level, not inside an Or or a Not. | Shared API messages | stays |
| `service.planNoHandset` | Rows with no handset are left out. Filter on an IMEI or a TAC to see them. | Shared API messages | stays |
| `service.planNumber` | Read by number: the copy of current state sorted by phone number. | Shared API messages | stays |
| `service.planRange` | Read by a range of numbers within each day of the range. | Shared API messages | stays |
| `service.planTac` | Read by TAC: a TAC is the first eight digits of an IMEI, so each is a range of the handset-ordered copy. | Shared API messages | stays |
| `service.planningCapabilityIsNotServiceTheOperatorSFiles` | Capability is not service. The operator's files hold no satellite subscription or use, so these are the numbers that could be offered it, not those who have it. | Network planning | stays |
| `service.planningItWasBuiltBeforeTheLifecycleMeasuresExisted` | It was built before the lifecycle measures existed, so it holds none. The import worker builds a run with them when it is idle; until it is published there is nothing to show here. | Network planning | stays |
| `service.planningNothingInTheCatalogueOrTheOperatorS` | Nothing in the catalogue or the operator's files says when a handset was made or bought. A handset's age here is how long the network has seen it, and a model's is the GSMA allocation of its TAC - which comes before the model is sold. | Network planning | stays |
| `service.planningNothingInTheOperatorSFilesSaysWhether` | Nothing in the operator's files says whether a SIM is physical or an eSIM, so the numbers that could move to an eSIM cannot be told from those that already have one. | Network planning | stays |
| `service.planningTheGSMACatalogueHasNoTrackerDeviceType` | The GSMA catalogue has no tracker device type. Modules, modems, IoT devices, routers and vehicle units are classed as IoT / M2M; a tracker sold as one of those is counted there, and cannot be told apart. | Network planning | stays |
| `service.planningTheGSMACatalogueHasNoVoLTEFieldIts` | The GSMA catalogue has no VoLTE field: its IMS columns describe emergency calling, and the band text mentions VoLTE for a handful of models. A handset with LTE is not shown to have VoLTE, so voice after a 3G switch-off cannot be assessed from this data. | Network planning | stays |
| `service.planningTheOperatorSFilesSayWhichHandsetA` | The operator's files say which handset a number uses, never the band or cell it used. A band a model supports is not shown to be used on the network, and a model may support a band the record omits. | Network planning | stays |
| `service.referenceADeviceModelWhatATACIsFrom` | A device model: what a TAC is, from the active GSMA catalogue. | Integration / API reference | stays |
| `service.referenceAMeasureOfADaySWholeFile` | A measure of a day's whole file that is far from its usual value, above or below. | Integration / API reference | stays |
| `service.referenceAModelSCapabilitiesAsTheGSMACatalogue` | A model's capabilities, as the GSMA catalogue records them; null where it does not say. | Integration / API reference | stays |
| `service.referenceANumberSIMIMSIOrICCIDOrHandset` | A number, SIM (IMSI or ICCID) or handset: its bindings, active and ended, with derived ICCIDs and each handset's model, type and capabilities. | Integration / API reference | stays |
| `service.referenceANumberSSIMSOrHandsetS` | A number's, SIM's or handset's history, binding by binding and grouped by what it was bound to. | Integration / API reference | stays |
| `service.referenceAPhoneNumber10DigitsWithOrWithout` | A phone number (10 digits, with or without a country code), an IMSI (15), an ICCID (19) or an IMEI: its 14 digits, 15 with its check digit, or 16 as an IMEISV. | Integration / API reference | stays |
| `service.referenceARateAboveThisManyTimesTheReference` | A rate above this many times the reference days' median is flagged. | Integration / API reference | stays |
| `service.referenceARegisteredSystemSIdAndSecretFor` | A registered system's id and secret for a 15-minute bearer token (RFC 6749 §4.4). | Integration / API reference | stays |
| `service.referenceAStretchOfTimeOverWhichTheFeed` | A stretch of time over which the feed held a binding, or any binding of a group, as active. | Integration / API reference | stays |
| `service.referenceAddsOfBindingsAlreadyHeldMostlyTheDump` | Adds of bindings already held; mostly the dump being a month, not a moment. | Integration / API reference | stays |
| `service.referenceAppliedRedundantAnAddOfSomethingAlreadyHeld` | "applied", "redundant" (an add of something already held) or "orphan" (a remove of something not held). | Integration / API reference | stays |
| `service.referenceBindingsOverTheBaseSBindings0To` | Bindings over the base's bindings, 0 to 1; null when the base is empty. | Integration / API reference | stays |
| `service.referenceBindingsWhoseEventsEndInADifferentState` | Bindings whose events end in a different state from current state. Zero unless a day is part way through being imported. | Integration / API reference | stays |
| `service.referenceCRMSSIMSwapsActivationsAndDeactivationsDelivered` | CRM's SIM swaps, activations and deactivations, delivered by Lodestone. Idempotent by event id. | Integration / API reference | stays |
| `service.referenceDaysSinceTheFeedFirstNamedItNull` | Days since the feed first named it; null when it came from the initial dump. | Integration / API reference | stays |
| `service.referenceEachDailyFileJudgedAgainstTheOrdinaryDays` | Each daily file judged against the ordinary days: shifted IMEIs, SIMs with several numbers, malformed IMEIs. | Integration / API reference | stays |
| `service.referenceEachDaySFileJudgedAgainstTheOrdinary` | Each day's file judged against the ordinary days, and what "ordinary" was. | Integration / API reference | stays |
| `service.referenceEveryBindingOfOneIdentifierOverTimeAnd` | Every binding of one identifier over time, and what CRM declared about it. | Integration / API reference | stays |
| `service.referenceEveryBindingSharingOneRelatedIdentifierOneSIM` | Every binding sharing one related identifier - one SIM of a number, say - combined. | Integration / API reference | stays |
| `service.referenceFalseWhenItHasNoStoredRowEvery` | False when it has no stored row: every measure is below its storage floor. | Integration / API reference | stays |
| `service.referenceFalseWhenMostOfItsEvidenceWasSet` | False when most of its evidence was set aside as feed defects. | Integration / API reference | stays |
| `service.referenceForAHistoryCategoryHowOftenItHappened` | For a history category, how often it happened (periods of a length, redundant adds, orphan removes); for current state, 0. | Integration / API reference | stays |
| `service.referenceHandsetsShownToShareAPhysicalDeviceWith` | Handsets shown to share a physical device with one of the above. | Integration / API reference | stays |
| `service.referenceHowFarApartTheTwoSerialNumbersAre` | How far apart the two serial numbers are, for `step` and `twinStep`. | Integration / API reference | stays |
| `service.referenceHowManyPhoneNumbersHaveBeenSeenOn` | How many phone numbers have been seen on both. This is the evidence: it is what distinguishes a real pair from two handsets that merely came off the line one after another. | Integration / API reference | stays |
| `service.referenceHowManyPhonesOfTheModelShowedThe` | How many phones of the model showed the rule; null for the likely ones. | Integration / API reference | stays |
| `service.referenceHowTheTwoAreKnownToBeOne` | How the two are known to be one handset. Measured for the model: `nextSerial`, `twinTac` (the model's other TAC, the same serial), `twinStep` (the other TAC, a serial a fixed step away) and `step` (one TAC, a fixed step). Likely only: `general`, a pattern of other models where none is learned for this one, and `iphone`, two IMEIs of one iPhone model on one number. | Integration / API reference | stays |
| `service.referenceInvalidOrAnIdUsedBeforeForDifferent` | Invalid, or an id used before for different content. The others were stored. | Integration / API reference | stays |
| `service.referenceItsModelNullWhenTheTACIsNot` | Its model; null when the TAC is not in the catalogue and the network has not counted it. | Integration / API reference | stays |
| `service.referenceMsisdnImsiIccidOrImeiReadFromThe` | msisdn, imsi, iccid or imei; read from the length when left out. Fifteen digits are an IMSI unless this says imei. | Integration / API reference | stays |
| `service.referenceNotYetRemovedByTheFeedFromCurrent` | Not yet removed by the feed, from current state. Not proof the SIM is in the handset today. | Integration / API reference | stays |
| `service.referenceOAuth20ClientCredentialsARegisteredSystem` | OAuth 2.0 client credentials: a registered system's id and secret for a bearer token. | Integration / API reference | stays |
| `service.referenceOneBindingANumberASIMAndAAlt` | One binding - a number, a SIM and a handset together - over time. | Integration / API reference | stays |
| `service.referenceOneDaySBindingAddsAndRemovesA` | One day's binding adds and removes, a page at a time, for a copy kept in step. | Integration / API reference | stays |
| `service.referenceOneIdentifierSHistoryEveryBindingOverTime` | One identifier's history: every binding over time, and what was declared about it. | Integration / API reference | stays |
| `service.referenceOneIdentifierToResolveInTheBodyNever` | One identifier to resolve. In the body, never the URL (MCI red lines, §2-3 row 7). | Integration / API reference | stays |
| `service.referencePISRiskMeasuresForItAndThe` | PI's risk measures for it and the evidence level they reach - an observation, not a verdict; null when they are unavailable. | Integration / API reference | stays |
| `service.referencePerFamilyHowManyBoundEntitiesHaveStored` | Per family, how many bound entities have stored measures, and at which levels. Names nobody. | Integration / API reference | stays |
| `service.referencePrimaryInventorySMachineInterfaceForTheSystems` | Primary Inventory's machine interface for the systems of the SIM and eSIM estate: Lodestone (IEH) first, and Tessera (PDC) where it is registered directly. OAuth 2.0 client credentials; every identifier in a request body, never a URL. See docs/integration/PI-API-CATALOG.md. | Integration / API reference | stays |
| `service.referenceRFC6749442TheClientAuthenticates` | RFC 6749 §4.4.2. The client authenticates with HTTP Basic, or with client_id and client_secret here. | Integration / API reference | stays |
| `service.referenceRelatedKindsLeftOutBecauseTheCallerMay` | Related kinds left out because the caller may not look them up. | Integration / API reference | stays |
| `service.referenceRowsTheEngineReadTheNumberThatTells` | Rows the engine read. The number that tells an index from a scan. | Integration / API reference | stays |
| `service.referenceSectionsTheCallerIsNotPermittedToSee` | Sections the caller is not permitted to see, named rather than silently dropped - an empty list and a forbidden list look identical otherwise, and the difference matters. | Integration / API reference | stays |
| `service.referenceSeveralIdentifiersAtOnceEachAnsweredAsA` | Several identifiers at once, each answered as a lookup or refused on its own. | Integration / API reference | stays |
| `service.referenceTheCursorToSendNextTheLastSequence` | The cursor to send next: the last sequence returned, or the one sent when nothing was. | Integration / API reference | stays |
| `service.referenceTheDataQualityCategoriesOfTheNewestPublished` | The data-quality categories of the newest published measures run, or why there are none. | Integration / API reference | stays |
| `service.referenceTheDayADailyFileLastSaidAnything` | The day a daily file last said anything about it, or null when none ever has - meaning it is present only because the initial dump listed it and nothing has removed it since. | Integration / API reference | stays |
| `service.referenceTheDeviceAndSIMFactsAPolicyDecision` | The device and SIM facts a policy decision is written against: observations, never a decision. | Integration / API reference | stays |
| `service.referenceTheEntitiesOfOneFamilyBoundToAn` | The entities of one family bound to an entity in the 30 days, counted by level. | Integration / API reference | stays |
| `service.referenceTheFactsAPolicyDecisionIsWrittenAgainst` | The facts a policy decision is written against (Tessera): what PI observed, never a decision. Whether something is eligible, blocked or grey-listed is Tessera's to say. | Integration / API reference | stays |
| `service.referenceTheFirstDayIsTheInitialDumpS` | The first day is the initial dump's, which covers a month, not a day. | Integration / API reference | stays |
| `service.referenceTheIdentifierAsPIHoldsItANumber` | The identifier as PI holds it: a number as its ten digits, an IMEI as its fourteen; an ICCID as sent. | Integration / API reference | stays |
| `service.referenceTheLevelOfThisEntityTogetherWithThose` | The level of this entity together with those bound to it in the 30 days: SuspiciousPattern when risk signals of two different families hold among them, otherwise the highest of their levels up to RiskSignal. | Integration / API reference | stays |
| `service.referenceTheLowestSequenceStillKeptACursorBelow` | The lowest sequence still kept; a cursor below it means events were missed. | Integration / API reference | stays |
| `service.referenceTheMeasuresOfTheWholeFileThatAre` | The measures of the whole file that are far from their usual value; most days, none. | Integration / API reference | stays |
| `service.referenceTheModelSGSMADeviceTypeSmartphoneModem` | The model's GSMA device type: Smartphone, Modem, IoT Device and so on. | Integration / API reference | stays |
| `service.referenceTheSIMByIMSIOrLeaveItOut` | The SIM by IMSI, or leave it out and name it by ICCID. | Integration / API reference | stays |
| `service.referenceTheSIMSICCIDDerivedFromTheIMSI` | The SIM's ICCID, derived from the IMSI by the operator's numbering; null when it does not apply. | Integration / API reference | stays |
| `service.referenceTheSenderSOwnReferenceSuchAsAn` | The sender's own reference, such as an order number. Opaque to PI. | Integration / API reference | stays |
| `service.referenceTheStateOfPISDataForA` | The state of PI's data, for a client deciding whether to read now. | Integration / API reference | stays |
| `service.referenceTrueWhenAnyCheckOrAMeasureOf` | True when any check, or a measure of the whole file, is out of line. | Integration / API reference | stays |
| `service.referenceTrueWhenTheIdentifierHasMoreBindingsThan` | True when the identifier has more bindings than the server will return. | Integration / API reference | stays |
| `service.referenceTwoIMEIsShownToBeTheTwoRadios` | Two IMEIs shown to be the two radios of one physical handset. | Integration / API reference | stays |
| `service.referenceWhatABindingSHandsetCanDoBy` | What a binding's handset can do, by its model in the active GSMA catalogue; null where the catalogue does not say. The model's full record - bands, SIM slots, NFC - is the device model route's. | Integration / API reference | stays |
| `service.referenceWhatATACIsMakeModelDeviceType` | What a TAC is: make, model, device type and capabilities, from the active GSMA catalogue. | Integration / API reference | stays |
| `service.referenceWhatCRMDeclaredAboutTheNumberOrTheAlt` | What CRM declared about the number or the SIM, newest first; empty for a handset. | Integration / API reference | stays |
| `service.referenceWhatTheModelCanDoNullWhenThe` | What the model can do; null when the active catalogue does not list the TAC. | Integration / API reference | stays |
| `service.referenceWhenAnyOfItsBindingsWasHeldOverlapping` | When any of its bindings was held: overlapping and same-day periods joined. | Integration / API reference | stays |
| `service.referenceWhenThatIsWhyItIsAnAnomaly` | When that is why it is an anomaly: how many of the entity's additions were set aside as feed defects. | Integration / API reference | stays |
| `service.referenceWhetherTheActiveCatalogueListsItSeenOn` | Whether the active catalogue lists it; seen on the network but unlisted otherwise. | Integration / API reference | stays |
| `service.referenceWhetherTheNeighboursIdentifiersAreCompleteOrRedacted` | Whether the neighbours' identifiers are complete or redacted. The centre is always as typed. | Integration / API reference | stays |
| `service.referenceWithSetAsideAllOfTheEntitySAdditions` | With `setAside`: all of the entity's additions in the window, those set aside included. | Integration / API reference | stays |
| `service.referenceYyyyMMDdOfItsLastEventNull` | yyyy-MM-dd of its last event; null when no daily file mentioned it. | Integration / API reference | stays |
| `service.referenceYyyyMMDdTheDayItWasAdded` | yyyy-MM-dd: the day it was added, or the initial dump window's first day. | Integration / API reference | stays |
| `service.referenceYyyyMMDdTheDayTheFeedRemoved` | yyyy-MM-dd: the day the feed removed it; null while it has not. | Integration / API reference | stays |
| `service.reportExact` | SIMs and IMEIs are estimated (about 0.5%); bindings and numbers are exact. | Shared API messages | stays |
| `service.reportFirstSeen` | First seen is the first daily file that named the model - not a launch date. | Shared API messages | stays |
| `service.reportFirstWeeks` | The first weeks after the data starts are mostly models the initial dump's month happened to miss. | Shared API messages | stays |
| `service.reportFiveCategories` | The five categories sum exactly to the active rows. A row with no handset, 000000, malformed or invalid, is left out of every count. | Shared API messages | stays |
| `service.reportGapRow` | A missing day has no row: it is a gap, never a zero. | Shared API messages | stays |
| `service.reportInitialDump` | The starting point is the initial dump, which covers a 30-day window: part of the network's decline is that over-count resolving. | Shared API messages | stays |
| `service.reportMovement` | Movement counts events, not devices: a SIM moving between handsets thirty times is thirty adds and thirty removes. | Shared API messages | stays |
| `service.reportNetworkAge` | Days since the feed first named one of the model's handsets - not the age of any handset. | Shared API messages | stays |
| `service.reportNetworkWide` | Network-wide: this source has no vendor or device breakdown, so the dashboard's filters do not apply. | Shared API messages | stays |
| `service.reportNewestRun` | Of the newest planning run, which may be a few days behind the rest of the dashboard. | Shared API messages | stays |
| `service.reportNoRun` | No planning run is published yet: the figures are built after a delivery, while nothing is being imported. | Shared API messages | stays |
| `service.reportNoSignals` | No measures run with data-quality categories has been published yet. The worker builds one once the import queue has been quiet for five minutes; it takes about two hours. | Shared API messages | stays |
| `service.reportNotCounted` | The newest planning run was built before this was counted. The next one counts it. | Shared API messages | stays |
| `service.reportObserved` | Observed, not proven: a level states how strong the evidence is, never that anyone did anything. | Shared API messages | stays |
| `service.reportPhones` | Physical phones are of the newest planning run, which may be a few days behind the other figures. | Shared API messages | stays |
| `service.reportSameDay` | Same-day definition: a change spanning midnight is not counted, so these are a floor. | Shared API messages | stays |
| `service.reportUneven` | The two periods have different numbers of delivered days, so their totals are not like for like. | Shared API messages | stays |
| `service.riskHeld` | SIMs (IMSIs) not yet removed from this IMEI by the feed (dated bindings only; not presence) | Risk | stays |
| `service.riskMeasuresChanged` | The data has changed since these measures were computed - a new, late or corrected day, a GSMA version activated, or the storage floors changed. New measures are computed while the import worker is idle. | Risk | stays |
| `service.riskNotCalibrated` | Risk thresholds are not calibrated yet. Each is cut from the measured distribution at the number of entities analysts can review (ADR-014); until then nothing is judged. | Risk | stays |
| `service.riskNotComputed` | Risk measures have not been computed yet. The import worker computes them while it is idle; Sqm.Ingestion --refresh-risk computes them now. | Risk | stays |
| `service.riskNotDeployed` | Risk signals are not deployed on this server (analytics migrations 023 and 024). | Risk | stays |
| `service.riskSetAside` | {n} of {total} additions is set aside as a feed defect \| {n} of {total} additions are set aside as feed defects | Risk | stays |
| `service.riskSetAsideChanges` | {n} of {total} SIM changes is set aside as a feed defect \| {n} of {total} SIM changes are set aside as feed defects | Risk | stays |
| `service.riskWhole` | The list holds {n} entries against {reference} in the reference month, so it is held as a whole. | Risk | stays |
| `service.roleAuditorNote` | Reads every page and the audit log. Changes nothing, and cannot look up a subscriber. | Settings / Roles | stays |
| `service.roleOperatorNote` | Everything an Analyst can do, plus submitting and re-running imports. Cannot activate a TAC version, delete an import, or administer the system. | Settings / Roles | stays |
| `service.scopeLookUpNumbersSIMsIMSIOrICCIDAnd` | Look up numbers, SIMs (IMSI or ICCID) and handsets: their bindings, relationships, history and device models. | Integration / Clients | stays |
| `service.scopeReadTheDeviceAndSIMFactsAPolicy` | Read the device and SIM facts a policy decision is written against. | Integration / Clients | stays |
| `service.scopeReceiveIMSIsICCIDsAndIMEIsInFullWithout` | Receive IMSIs, ICCIDs and IMEIs in full; without it they are masked. | Integration / Clients | stays |
| `shell.dataThroughTitle` | Latest successfully imported day. No expected day is missing. \| Latest successfully imported day. {n} expected day missing. \| Latest successfully imported day. {n} expected days missing. | Shared navigation | removed: unused since the page header of W5 (351fdab); deleted in W10 |
| `shell.deviceHelp` | Every device model seen on the network, and the models seen for the first time. | Shared navigation | stays in the device name tip from the approved drawing (W5) |
| `shell.logHelp` | Every request and service event the API recorded, across restarts. | shell | moved to the page name tip (W5) |
| `shell.missingDays` | Data through {date} · {n} day missing \| Data through {date} · {n} days missing | Shared navigation | stays beside the data date (W5) |
| `shell.riskObservation` | Observed, not proven: a level says how strong the evidence is, never that anyone did anything. | Shared navigation | stays above the overview figures (W5) |
| `shell.uploadingTitle` | Uploading {n} file - open the Import Center to follow or cancel it \| Uploading {n} files - open the Import Center to follow or cancel them | Shared navigation | stays, as the upload indicator’s accessible description |
| `slots.handsetsHelp` | Every active IMEI, so a phone with two IMEIs can count twice. | Network planning | moved to the tip on Handsets |
| `slots.limit` | One slot in use means the other is empty or holds another operator’s SIM. The data cannot say which. | Network planning | stays |
| `slots.notBuilt` | The second SIM was not counted for this delivery. The next planning run adds it. | Network planning | stays |
| `slots.phonesNote` | A phone with two SIM slots has two IMEIs. Where the pair is known, it counts once. | Network planning | stays |
| `stored.chain.changed` | The {source} entry {idEntry} no longer matches seal {idSeal}: the entry or a seal before it was changed. | Monitoring / Audit log | stays |
| `stored.chain.shortened` | The chain ends at {idEnd}, but this server has seen it reach {idHighest}: the newest entries and their seals were removed. | Monitoring / Audit log | stays |
| `stored.image.border` | {nWhite}% of the source border is white or transparent - a tight trim reads this way too; check the background | Devices | stays |
| `stored.image.checksum` | the file's SHA-256 {idActual}... does not match image_sources.csv ({idExpected}...) - the file is not the one the package describes | Devices | stays |
| `stored.image.coverage` | the package maps this image to {nTacs} of {nTotal} TACs of the model - {nBindings} of {nActive} active bindings | Devices | stays |
| `stored.image.edges` | content touches {nEdges} of 4 source edges: trimmed tight to the device, or cropped - check the whole device is in frame | Devices | stays |
| `stored.image.ratio` | source aspect ratio {nRatio} - check it is one device, not a banner or a sheet of views | Devices | stays |
| `stored.image.resolution` | source {nWidth}x{nHeight}; the device was scaled {nScale}x to reach {nEdge} px - check it is not soft | Devices | stays |
| `stored.image.subject` | the subject fills {nCoverage}% of the source frame - check it is a product shot, not a scene | Devices | stays |
| `stored.image.variant` | the package calls this image '{product}' but the model is '{model}' - they differ by {difference} | Devices | stays |
| `stored.image.verified` | a reviewer verified the image shown for this model now - approving this replaces it | Devices | stays |
| `stored.import.absent` | The binding history is not deployed, so timelines will not include this day. Apply analytics migration 022 and run Sqm.Ingestion --backfill-history. | Imports | stays |
| `stored.import.blankLines` | The file has blank lines or bare-CR line endings, which ClickHouse cannot stream; it is being rewritten row by row, which is slower | Imports | stays |
| `stored.import.cancelOld` | Cancelled while loading; what it had written was removed. {day} held {nEvents} events from an earlier import, removed before this one began loading - the day is empty until a file for it is imported again. | Imports | stays |
| `stored.import.checkDevice` | {nRate}% of rows ({nRows}) carry the unknown-device code 000000. Ordinary days are around {nUsual}% (median of {nDays} reference days); this is {nTimes} times that. | Imports | stays, in the import timeline: until 2026-12-23 it was English on Persian pages too |
| `stored.import.checkMalformed` | {nRate}% of rows ({nRows}) carry an IMEI that is neither 14 digits nor the unknown-device code. Ordinary days are around {nUsual}% (median of {nDays} reference days); this is {nTimes} times that. | Imports | stays, in the import timeline: until 2026-12-23 it was English on Persian pages too |
| `stored.import.checkNumbers` | {nRate}% of SIMs ({nSims}) carried more than one phone number on this day. Ordinary days are around {nUsual}% (median of {nDays} reference days); this is {nTimes} times that. | Imports | stays, in the import timeline: until 2026-12-23 it was English on Persian pages too |
| `stored.import.checkShifted` | {nRate}% of rows ({nRows}) carry an IMEI that looks shifted by one digit: first digit dropped, a 0 added at the end. Ordinary days are around {nUsual}% (median of {nDays} reference days); this is {nTimes} times that. | Imports | stays, in the import timeline: until 2026-12-23 it was English on Persian pages too |
| `stored.import.deferred` | Dashboard figures not rebuilt yet: {nFiles} more {source} file(s) are queued behind this one, and each would rebuild the same snapshot again. The last of them rebuilds it once. This day's data is loaded and current now. | Imports | stays |
| `stored.import.diff` | {nAdded} TACs added, {nRemoved} removed, {nChanged} changed, {nKept} unchanged. {nAffected} active binding(s) sit on a TAC it adds, removes or changes, as the Devices page counted them at the last published delivery. | Imports | stays |
| `stored.import.diffLarge` | {nAdded} TACs added, {nRemoved} removed, {nChanged} changed, {nKept} unchanged. {nAffected} active binding(s) sit on a TAC it adds, removes or changes, as the Devices page counted them at the last published delivery. That is well above the {nThreshold} expected for one month's revision - worth confirming this is the intended file before activating. | Imports | stays |
| `stored.import.exclude` | {nRows} rows will be excluded; the file is being rewritten row by row rather than streamed directly, which is slower | Imports | stays |
| `stored.import.expected` | Expected at least {nExpected} columns, the file has {nActual}. This is not a GSMA TAC export. | Imports | stays |
| `stored.import.folded` | {nBindings} bindings had their state updated by this day. The last event by date decides a binding's state: for the newest day only that day is read; a day that arrived after later ones, or replaced one, re-derives its bindings from their whole history. | Imports | stays |
| `stored.import.hRebuilt` | The binding history for {month} was rebuilt from the event log ({detail}): {nEvents} events. | Imports | stays |
| `stored.import.length` | The device identifier was neither 14 digits nor the '000000' unknown-device sentinel. The row was imported. | Imports | stays |
| `stored.import.martFailure` | {nFailures} mart statement(s) failed. The day's data is imported and correct; the dashboard figures stay owed and are rebuilt when the worker is next idle. | Imports | stays |
| `stored.import.measured` | Feed quality measured. There are no reference days yet to judge it against. | Imports | stays |
| `stored.import.mismatch` | Row count mismatch for {day}: expected {nExpected} accepted rows, the store holds {nActual}. The day was removed rather than kept half-written. | Imports | stays |
| `stored.import.missingDay` | Cannot determine which day '{file}' describes: its name does not say one date, and none was given for it. | Imports | stays |
| `stored.import.modelsAbsent` | New models: not deployed, so this day's model counts were not recorded. Apply analytics migration 025 and run Sqm.Ingestion --refresh-tac-days. | Imports | stays |
| `stored.import.modelsMissing` | New models: this day's model counts were not written ({detail}). The import is complete; write them with Sqm.Ingestion --refresh-tac-days --from {idFrom} --to {idTo}. | Imports | stays |
| `stored.import.noMaker` | The manufacturer was blank or 'Not Known'. The row is kept; those devices will appear under an unknown vendor. | Imports | stays |
| `stored.import.notMeasured` | Feed quality was not measured: its tables do not exist. Apply the analytics migrations (020_feed_quality) and run Sqm.Ingestion --refresh-quality. | Imports | stays |
| `stored.import.ordinary` | Feed quality: in line with the {nDays} reference days on every check. | Imports | stays |
| `stored.import.partial` | Imported {nRows} rows for {day} as day {nSequence}; {nRejected} rejected and not imported. | Imports | stays |
| `stored.import.profiles` | Radio profiles: {nTacs} TACs parsed; {nUnknown} carry a band token no rule recognises, kept as written rather than guessed. | Imports | stays |
| `stored.import.qualityFailed` | Feed quality could not be read back for {day} after it was measured. | Imports | stays |
| `stored.import.ready` | TAC version {idVersion} is loaded and ready. It is NOT active - an administrator must activate it before the dashboard uses it. | Imports | stays |
| `stored.import.refused` | Failed: {detail}. Not retried - the file itself is the problem, so another attempt would fail the same way. | Imports | stays |
| `stored.import.removeDay` | {nEvents} events already exist for {day}; removing them so this file replaces that day rather than adding to it | Imports | stays |
| `stored.import.replaced` | Finished as {status}; now the effective import for this day, replacing job {idJob} | Imports | stays |
| `stored.import.riskAbsent` | Risk signals: not deployed, so this day's SIM changes were not recorded. Apply analytics migration 023 and run Sqm.Ingestion --refresh-risk-days. | Imports | stays |
| `stored.import.riskMissing` | Risk signals: this day's SIM changes were not written ({detail}). The import is complete; write them with Sqm.Ingestion --refresh-risk-days --from {idFrom} --to {idTo}. | Imports | stays |
| `stored.import.simChange` | Risk signals: {nChanges} SIM changes recorded; {nSetAside} of them set aside because the feed listed one of their SIMs under several numbers that day. | Imports | stays |
| `stored.import.simUnknown` | Risk signals: {nChanges} SIM changes recorded but not screened - this day's feed quality was not measured, so none of them will be listed until the day is refreshed. | Imports | stays |
| `stored.import.structureOk` | Structure checked: {nRows} records, {nTacs} distinct TACs, no repeats and no malformed records. | Imports | stays |
| `stored.import.tacCancelled` | Cancelled before TAC version {idVersion} was registered; what it had loaded was dropped. | Imports | stays |
| `stored.import.tacLength` | The TAC was not exactly 8 digits. Such a row cannot match any IMEI, so the devices it describes will show as unregistered. | Imports | stays |
| `stored.import.wrongColumn` | Column {nColumn} is '{column}', expected '{expected}'. Every column here is text, so a reordered header would load without a single error and put the wrong values in every column. | Imports | stays |
| `stored.notice.certificateExpired` | The certificate of the web address expired {time} UTC. Ask the certificate authority for a new one; from then on browsers refuse the address. | Notifications | stays |
| `stored.notice.certificateExpires` | The certificate of the web address expires {time} UTC. Ask the certificate authority for a new one; from then on browsers refuse the address. | Notifications | stays |
| `stored.notice.expired` | The secret of {client} ({idClient}) expired {time} UTC. Issue a new one on the API clients page and give it to the system's operator. | Notifications | stays |
| `stored.notice.expires` | The secret of {client} ({idClient}) expires {time} UTC. Issue a new one on the API clients page and give it to the system's operator. | Notifications | stays |
| `stored.notice.lock` | The account {account} was locked after repeated failed sign-ins, until {time} UTC. | Notifications | stays |
| `stored.notice.logins` | {nAttempts} failed sign-ins in the last {nMinutes} minutes, from {nAddresses} addresses, naming {nAccounts} accounts. See the audit log. | Notifications | stays |
| `stored.notice.none` | No backup of the database has succeeded since backups began to be expected, {time} UTC. | Notifications | stays |
| `stored.notice.siem` | Sending the audit trail to the SIEM has failed since {time} UTC: {detail}. Entries wait and will be sent once it answers. | Notifications | stays |
