# ADR-040: Notifications are found, told once, and read by the permissions of the moment

- **Status:** Accepted
- **Date:** 2026-12-23
- **Decided by:** the product owner chose NF-13 (notification centre) and NF-17 (notes on the time axis) of the feature study on 2026-12-22, and
  approved both as the prototype showed them on 2026-12-23, notes with a permission of their own.

## Context

Nobody was told anything. A failed import, a flagged day, a request waiting for a second person or a backup that did not run was seen by
whoever opened the right page. The security notices to administrators (ADR-029) are e-mails about accounts, and no mail relay exists yet.

And a chart by day could not say what a day was: the catalogue version of 14 September and the new way of counting of November look
like movements of the network.

## Decision 1: a service looks, and records what it finds

The API looks every minute in the operational database (imports, requests, backups) and every five minutes in ClickHouse (flagged days, risk
and planning runs), and writes one row for each event (`auth.notification`, operational migration 034).

- **Each event has a name, and a name is told once.** `importFailed:417` or `dayFlagged:2026-10-26:rows` cannot appear twice, whoever looks and
  however often. One replica leads each round by an advisory lock, like the security notices.
- **Nothing that raises an event knows about notifications.** The import worker, the refreshes and the export rule stay as they are, and a
  notification can never fail an import.
- **Facts, not sentences.** A row holds the kind, the day, the number, the file or the person. The page writes the sentence in the reader's
  language.
- **What is settled is read.** A held file somebody released, a request that was decided or a backup that ran again no longer counts as unread
  for anyone.
- **News is a week old at most.** The first start tells the last seven days, and what is still open whenever it began.

## Decision 2: who is told is decided when they look

A row does not name its readers. The list shows a person the kinds their permissions cover **at that moment**, less the ones they turned off, of
the last 30 days and not from before their account existed. Somebody who loses a permission no longer sees what it covered, and a new
colleague does not start with a month of unread news. A decision on a request goes to the person who asked, and nobody is asked to decide on
their own.

`docs/design/first-and-second-group.md` has the ten kinds and their permissions. Three limits are settings (`Notifications`): the data is late
after 45 days, a missing day is told six hours after a later one came in - several days are often sent together, not always in order - and an
event is news for seven days. Each missing day is a message of its own: up to 31 October the feed had skipped eleven days, in six gaps of one to
three.

## Decision 3: a note belongs to a day

A note is a day and 3 to 120 characters, written by a person (`note.write`: Analyst, Administrator) and read by everyone who sees a chart by
day. **A text that names somebody is refused**: ten digits or more in a row, or a telephone number in groups, in Latin or Persian digits. Its author
alone removes it. The audit trail has the day and the note's number, not its words.

The product adds two kinds of its own, worked out when they are asked for and stored nowhere: the day a GSMA version came into use, and the
day a planning run began to count another way.

## Options not taken

| Option | Why not |
|---|---|
| Events raised where they happen, through a queue or an outbox | A change in every place that has news, and a delivery to guarantee, for news that may be a minute old. The outbox of ADR-024 is for other systems |
| A push connection (server-sent events) | The page asks once a minute. Nothing here is lost in a minute, and a connection for each open tab is one more thing to keep alive |
| A row for each reader | Everyone times every event, and wrong as soon as a permission changes |
| E-mail | There is no mail relay (`docs/backlog.md`). The rows are ready for it |
| Notes on any chart, or on a figure | A day is the one thing every chart by day shares |

## Consequences

- A notification can be up to a minute late, and one about a result up to five.
- A look at the operational database takes 0.07 s on the laptop, of which 0.03 s is work (297 imports, 2026-12-23).
- A look that fails is written to the log and made again. A ClickHouse that does not answer within 180 seconds counts as failing: .NET
  reports it as a cancelled task, and one let through ends the service, and with it the API (`NotificationServiceTests`).
- A kind that is added needs a line in `NotificationKinds.All` with its permission, its name in the interface's `NOTIFICATION_KINDS`, a group on
  the settings page, and a sentence in both languages. `Notifications.spec.ts` fails until all of them are there.
- Notes are read with every chart by day. They are few, and one answer serves the page.
