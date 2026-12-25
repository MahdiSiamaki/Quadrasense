# Running Quadrasense: capacity, incidents, continuity

**Status:** written 2026-12-25 for MCI's ISMS service audit (`07-…`: C4, D3, H, J, L, M). A proposal: the numbers in
**bold italics** and the names are the owner's to approve, and none of it counts as evidence until they are.

One page for the three questions an operator has: is it getting full, what do I do when it breaks, and how does it
come back when a whole site is gone.

---

## 1. Capacity

### What is watched, and what each threshold asks for

At 70% there is time to ask for more; at 85% there is not. A request for storage on MCI's platform is a ticket, so the
first threshold has to come weeks before the second. The rules are in `deploy/monitoring/`; without a Prometheus the
Health monitor page shows the same (`docs/operations/monitoring.md`).

| What | Read from | 70% | 85% | Who |
|---|---|---|---|---|
| **The analytics store's disk** - what fills first | ClickHouse; `AnalyticsStorageFilling`, `…NearlyFull`, and `…FullWithinSixWeeks` from the last week's growth | ask for half as much again | hold the imports until it has come. The last tenth is never usable: a merge writes the new part before it drops the old | *to fill in* |
| The other volumes: originals, PostgreSQL, backups, the API's journal | the platform; `VolumeFilling`, `VolumeNearlyFull` | ask for more | the same day | |
| Memory of each part | the platform; `MemoryNearLimit` | - | look at what runs; raise the limit in the environment's overlay | |
| Processor | the platform; `ProcessorNearLimit`, half an hour above | - | expected while a day is imported; otherwise as memory | |
| People and requests | the Performance page; request rate and duration | - | more than two in a hundred requests over a second, for a day | |
| Time a day's import takes | the Import Center | longer than half of the time between two files | longer than the time between two files: it will never catch up | |

### How it grows

Measured on 2026-12-25 on the laptop, whose data ends on 31 October 2026, and what follows from it:

| | Then | A month | After a year | After two |
|---|---|---|---|---|
| ClickHouse: the bindings and everything that happened to them | 208 GiB | 20 GiB: the event log 6.4, its three histories 7.9 (11.8 in October), the current state 4 | 450 GiB | 690 GiB |
| ClickHouse: `agg_tac_population`, one share for each daily file | 1 GiB a file | **30 GiB** | 365 GiB | 730 GiB |
| Originals | 41 GiB | 10 GiB | 160 GiB | 280 GiB |
| PostgreSQL | 0.3 GiB | the monitoring archive: 1 GB a year for each API | 2 GiB | 4 GiB |
| Backups (seven of PostgreSQL's) | - | grows with it | 3 GiB | 6 GiB |

**Six gigabytes in ten are one table nobody looks back into.** `agg_tac_population` answers the filtered dashboards for the
newest delivery only, and Planning for the deliveries it has runs of; every older share just stays. This page counted 20
GiB a month until the server was measured. With the shares thinned out - the newest week, the last file of each month and
those a planning run was made on - production's 1,500 GiB hold two years with half to spare; as it is, they are full after
two. It is a deletion, so the owner decides (README, decision 19; `docs/backlog.md`).

What else changes the line:

- **The daily file.** October's histories are half as large again as the months' before. `AnalyticsStorageFullWithinSixWeeks`
  is there for that.
- **A new table or a rebuild** needs room for the old and the new at once. The largest is about 60 GiB.
- **Nothing is ever deleted** - the owner's decision, because the operator's first dump cannot be asked for again.

**The review**, every three months, ten minutes: what grew since the last one, what is planned, whether two years still
fit, how long the last storage request took. Written down as a line in the change log of the deployment repository.

### Limits that keep one thing from starving another

Every question to ClickHouse has a budget of rows, memory and seconds; a person runs two at a time and Explorer four in
all; an import takes one thread for its heavy statements and gives way to people (ADR-021). Sign-ins are limited by
address. Every container has limits of its own. Logs turn over at 250 MB a container, ClickHouse's own tables of queries
after 30 days, and the newest seven backups are kept. These are changed like code: by a merge request.

**The target**, for the monthly report: ***available 99% of working hours; nine pages in ten within two seconds; a day's
file in the figures within two hours of its arrival.*** The figures come from Monitoring and the Import Center.

## 2. Incidents

### How bad

| | What it is | Examples | Somebody starts within | Tell |
|---|---|---|---|---|
| **1** | Subscriber data seen, taken or changed by somebody who may not; or everything down | an account used by a stranger; the audit trail does not add up; both sites gone | ***30 minutes, any time*** | the SOC and the service's owner, at once |
| **2** | A part is down, or a figure people decide by is wrong | sign-in fails for everybody; an import wrote wrong counts | ***2 working hours*** | the owner; the people who use it |
| **3** | It works, worse | one page slow; a day's file late | ***the next working day*** | whoever noticed |
| **4** | Nobody is held up | a wrong word | with the next release | - |

Names, telephone numbers and who stands in: *in the copy that is handed over, never here*.

### What to do

1. **Write down** when, what was seen, by whom. The clock of every part is UTC in the logs.
2. **Keep the evidence before touching anything** (1 and 2): the Audit log and the Operational logs as files for the hours
   around it; `oc logs <pod> --previous`; the pod's description. The audit trail itself cannot be lost by restarting.
3. **Stop it.** An account: close it - every session of it ends at that moment. A client: deactivate it. A key or a
   password that may be known: `06-…`, rotation. Something from outside: the web Service's address can be taken away
   while the rest runs.
4. **Mend it**, as a release if at all possible. By hand only in the `maintenance` pod, which writes who and when into the
   audit trail for a restore, and for a password.
5. **Tell people** it is over, and what they have to do again.
6. **Within five working days** for 1 and 2: what happened, why it could happen, why nobody saw it earlier, what is changed
   so that it cannot again, who does that and by when. A test that fails without the correction, where there can be one -
   which is this project's rule anyway.

| Written down for each | |
|---|---|
| When it began, was seen, was stopped, was mended | the four times the audit asks for |
| What was touched | which data, whose |
| The cause, the correction, its owner and date | closed when it is in production |

### The first look

| Seen | Look at | Usually |
|---|---|---|
| No page opens | `oc get pods`; the certificate's end on the Security page | a certificate that ended; a failed release: revert it |
| Everybody has to prove they are no robot, or is refused | Audit log: do all entries show one address? | the person's address is lost on the way: `base/web.yaml`, `externalTrafficPolicy` |
| Pages open, figures say they cannot be read | the store: `oc logs sts/clickhouse`; its disk | a full disk; a restart after an unclean stop, which reads its parts first |
| Yesterday's file is not there | the Import Center: held, failed, waiting? | held by the check before it enters (ADR-039): somebody with `import.reprocess` decides |
| "No recent backup" | `oc get jobs`, the log of the last one | the volume is full; the key is missing |
| "The audit trail has been altered" | the Audit log's banner: from which entry on | **severity 1**: do not mend it, call the SOC |

## 3. Continuity

### What there is to lose

| Data | Can it be made again? | From |
|---|---|---|
| The uploaded originals | **No.** The operator will not send the first dump again | nothing: they are the source of everything else |
| Accounts, rights, dashboards, notes, the audit trail | No | the daily backup |
| Every figure and history in ClickHouse | Yes, slowly | the originals: about 250 days at half an hour each is **five days** |
| Keys and passwords | No | the vault. Without the authenticator key nobody signs in; without the backup key no backup opens |
| The system itself | Yes | Git, and the images |

### Where one failure stops it

| | What covers it today | What would |
|---|---|---|
| A pod | the platform starts another in seconds; web and API have two | - |
| A node | the same; a store's volume follows it, a few minutes | - |
| **ClickHouse** or **PostgreSQL**: one server each | the platform restarts it. Nothing answers meanwhile | a second copy of each (`03-…` §5) |
| **The site** | nothing copies the data to the other one | the same, across sites; or the copies below |
| The one person who knows | this folder | a second administrator who has done a restore |

### How fast it should be back - for approval

| | How much may be lost (RPO) | Back within (RTO) | What it takes |
|---|---|---|---|
| **Today, as built** | a day of accounts and dashboards; **everything, if the site is lost with its volumes** | 1 hour for a store that lost its database; **5 days** for the figures | - |
| **Proposed for going live** | ***24 hours*** | ***8 hours*** | the daily backup, a copy of the originals and a native backup of ClickHouse in object storage at the other site. No new software: a bucket, and the archive job (`06-…`) pointed at it |
| With replicated stores | minutes | minutes | a second copy of both stores: the large change of `03-…` §5 |

The proposal is the cheap step that takes the two sentences in bold away. The replicated stores answer the red line for
two active sites (§2-3 row 9) and are the owner's decision.

### When this plan starts

The service's owner says so, when the main site will not be back within ***4 hours***, or when its data is known to be
lost. Nobody else, and in writing: two sites both taking uploads would have to be put together again by hand.

### Getting a store back

**PostgreSQL**, from the newest backup - rehearsed on 2026-11-27 and 2026-12-25:

```bash
oc scale statefulset/api deployment/worker --replicas=0
oc create job --from=cronjob/maintenance maintenance
oc exec -it job/maintenance -c database -- ls -t /var/lib/postgresql/data          # which backups there are
oc exec -it job/maintenance -c migrator -- \
  dotnet Sqm.Migrator.dll --authorise-restore --username <administrator> --file <backup>
oc exec -it job/maintenance -c database -- bash /backup-scripts/restore.sh <backup>   # asks for the token above
oc delete job maintenance migrate grants --ignore-not-found
```

then sync in ArgoCD (or `oc apply -k`), which runs any newer migration and the grants again, and scales both back up.

**ClickHouse**: with a native backup, `RESTORE DATABASE sqm`. Without one: an empty volume, the migrations, the catalogue,
the dump, then every day again (`02-…` §5, way B).

### Moving to the other site

| | |
|---|---|
| 1 | Close the main site's address, if it can still be reached: one writer only |
| 2 | The other site's namespace runs `prd` already, empty: check that its secrets hold the **same** authenticator and backup keys |
| 3 | Copy the newest backup and the originals into its volumes |
| 4 | Restore both stores as above; look at the newest day in the Import Center |
| 5 | Sign in; Audit log: is the chain intact? |
| 6 | Ask for the name to point to the other site's address |
| 7 | Tell people, and which day's changes to their dashboards are lost |

### Practice

| | How often | Last |
|---|---|---|
| Restore of PostgreSQL, timed | every quarter | 2026-12-25, in a Kubernetes on the laptop, with made-up data |
| Restore of ClickHouse, timed | every quarter, once there is a native backup | never |
| The whole move to the other site | every year | never |
