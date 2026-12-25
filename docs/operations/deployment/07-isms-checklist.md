# MCI's service audit checklist, against Quadrasense

**Status:** written 2026-12-25, from MCI's *ISMS service audit checklist*, version V00_06 (dated 1405/09/01,
22 November 2026). Re-check every row when the form is revised and before each audit.

**What this is.** The information-security office scores every service in production with this form. `04-…` is
what a system must meet to be let in; this is what it is asked for afterwards, year after year, and much of it
is about how the service is *run*. Each row below is the requirement in our own words, what Quadrasense has for
it, and what is still to do.

**Not reproduced here.** The form is classed confidential and this repository is public. Rows are cited by
their code; the form, and our own scores for each row, are on the owner's machine (`.private/mci/`).

**How it scores.** Each row gets 0 to 100: 0 nothing, 25 informal, 50 partly, 75 mostly, 100 complete *with
evidence that can be seen* - a setting, a log, a report, a sample; what somebody says does not count. A row
that does not apply is left empty with its reason. Rows weigh 1 to 5 (in brackets below), and **a row of weight
4 or 5 under 50 is an "important gap"**. The weighted average is the maturity: 85 and over optimal, 70 managed,
50 evolving, 25 initial.

**Whose.** *Ours* - in the software or its deployment. *Owner* - a decision or a document only the owner can
give. *MCI* - a process or a platform of the organisation, which the audit looks at through our service.

| Legend | |
|---|---|
| **met** | true today, and the evidence is named |
| **partly** | part of it is, or it is built and waits for something outside |
| **gap** | not true today |
| **MCI** | not ours to do; what we hand over for it is named |

---

## A - Identity and access

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| A1 (5) | Least privilege; an approved role-access matrix, and twenty accounts that match it, subscriber data above all | 34 named permissions, five built-in roles, every route behind one (`EndpointAuthorizationTests` fails on a route without). The matrix is in `08-…` §2 | The office's approval of the matrix; the sample comes from Settings, Users | partly |
| A2 (5) | An account is made, changed and closed only on a request in MCI's access system, approved; a leaver is out within the agreed time | Every change is in the audit trail with who and when; closing an account ends its sessions in the same transaction | The request is MCI's process. Whoever makes the account follows it: `08-…` §3 | MCI |
| A3 (4) | Ordinary accounts reviewed every three months, privileged ones every month, with a record; accounts unused for three months closed | The last sign-in of every account is kept and shown | **The access review is approved and being built** (NF-26, `docs/design/rest-of-the-study.md`). It was drawn for twice a year; this row asks for more, and is followed | gap |
| A4 (5) | A second factor for every privileged account; password length, complexity, expiry and history; a lock after five failures | An authenticator for **everyone** (ADR-027); a lock after five (ADR-030); at least 12 characters | Expiry and history are built and off, complexity is not there: the owner decided so on 2026-11-26 and the form asks for all three | partly: owner |
| A5 (5) | Sign-in through the central directory. Without it: a justification, an accepted risk, and local accounts for emergencies only | Local accounts. The seam for a directory exists (`IPasswordAuthenticator`; an account can carry an external identity) | Decide: connect it, or ask the office to accept the risk for a small internal service with a second factor for everybody | gap: owner |
| A6 (5) | No default passwords, no shared accounts; a list of service accounts with owner and purpose; secrets in a vault, rotated | No password is shipped: each is made on the server it serves. Every service account has its own rights (`08-…` §3). Two keys at once can be read, so a key can be changed without a break (`06-…`) | The organisation's vault for `.env` and the OpenShift Secrets; a date for each rotation | partly |
| A7 (5) | Privileged access only through PAM; an administrator's account apart from the everyday one; few, listed; sessions recorded | The platform is reached through PAM and a terminal server only (`03-…` §1). In the product, administrators are listed, have a second factor and are audited | Two accounts for a person who administers and also works with the data: the rule is in `08-…` §2 | partly |
| A8 (3) | Developers do not change production directly; whoever asks and whoever approves are two people | On OpenShift: a merge request in the deployment repository, merged and synced by somebody else (`deploy/openshift/README.md`) | The department server deploys every push of `main` by itself. It is a test stage; not a pattern for production | partly |
| A9 (4) | Contractors: a named account with an end date, a second factor, activity reviewed, closed at the end | Named, with a second factor, audited | **An account has no end date**: a field on the account form, so the owner's approval | gap: owner |
| A10 (4) | Access by the class of the data; special access off unless given; at least two people who can administer | Full identifiers need `identifier.reveal`; exports a reason and a limit, large ones a second person (ADR-038). An alert when fewer than two administrators are left (`QuadrasenseOneAdministrator`) | - | met |
| A11 (3) | Access out of hours limited; an idle session cut (five minutes is suggested); remote access limited by address | The idle limit is the administrators' setting, 5 to 480 minutes (ADR-030), and a page refreshing itself does not count as use (ADR-027). An integration client can be limited to addresses | It starts at 480. What it should be on MCI's platform is the owner's word | partly: owner |

## B - Networks

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| B1 (5) | Zones, everything refused unless opened, an approved map; people have no direct way to the databases | On OpenShift every pod refuses everything, in both directions, and one rule opens each connection of the table in `03-…` §2 (`deploy/openshift/base/network.yaml`, held to the table by `OpenShiftManifestTests`). On the server only the web container has a port | The map in the office's own form | partly |
| B2 (4) | Each rule written down with its reason and owner; reviewed every six months; no any-to-any | `08-…` §4 | The review, every June and December | partly |
| B3 (4) | Network devices hardened and managed | - | - | MCI |
| B4 (4) | Refused at the edge by default; a WAF in front; servers have no internet; a list of what is exposed | One address with 443, and 80 which only leads there. Nothing in the running system calls the internet. nginx accepts a WAF in front and still sees the person's address (`deploy/images/web/nginx.conf`) | The WAF, with the ingress request | MCI |
| B5 (3) | Traffic between systems encrypted; a list of interfaces, each with an owner, its authentication and its allowed addresses; no secret in code; calls logged | Everything between the parts is TLS on OpenShift, and each checks the other's certificate. The list is `08-…` §3. Every integration call is logged with its client, refusals audited | Addresses are optional for a client: making them compulsory is the owner's word. On the department server the parts talk in clear, inside one machine | partly |

## C - Logs and monitoring

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| C1 (5) | The kinds of events defined, all of them in the SIEM | The list is `08-…` §6. The audit trail goes to a syslog collector over TLS, with nothing lost while it is away (ADR-028) | The collector's address and certificate, from the SOC. Off until then | partly |
| C2 (4) | Kept 6 to 12 months at least, protected from change; one clock | The audit trail is kept for ever and sealed entry by entry: a change shows. The containers' own logs turn over | The platform's log forwarding, by ticket | partly |
| C3 (4) | What the SIEM should raise, with who answers and how fast; a real alert to show | `08-…` §6. The system raises the main ones itself, by e-mail, SMS and on the Security page (ADR-029) | The names, with the SOC | partly |
| C4 (4) | Availability, speed and capacity measured, with thresholds, a target and a regular report | Metrics of every part (ADR-029, ADR-035), rules in `deploy/monitoring/`, capacity warnings at 70 and 85% | The target (`09-…` §1), and who reads the monthly report | partly |

## D - Vulnerabilities

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| D1 (5) | Scans with credentials, monthly where it matters, and before going live | MCI's pipeline scans every image and stops at a critical finding that has a fix (`deploy/openshift/gitlab-ci.yml`) | The same stage of the department's pipeline is off until its Nexus has Trivy (ADR-031). The platform's own scans are the office's | partly |
| D2 (5) | A schedule; everything at least every six months | Every release, and the monthly patches (`01-…`) | - | partly |
| D3 (3) | A deadline by severity; exceptions approved | Critical 7 days, high 30, the rest with the monthly patches (`01-…`) | - | met |
| D4 (3) | A list of what goes out of support and when, with a plan | `08-…` §7 | **ClickHouse 25.8 is out of support**: the upgrade is the owner's decision | partly: owner |

## E - Hardening

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| E1 (5) | An approved baseline for each kind of asset, compared from time to time | Containers: the platform's `restricted` profile, held by a test. ClickHouse: users with written grants, no port that is not used, TLS only. PostgreSQL: encrypted connections only, a role each, `pg_hba.conf` of our own | The comparison with CIS for both databases and nginx, in uat | partly |
| E2 (3) | Configuration saved before and after a change, versioned; one restore tried | All of it is in Git. A restore of the database was rehearsed on 2026-11-27 (ADR-029), and in a Kubernetes for this deployment (ADR-042) | - | met |
| E3 (3) | Anti-malware on servers | The nodes are the platform's. An uploaded file is read as text and never run | - | MCI |

## F - Encryption

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| F1 (4) | TLS 1.2 or later, no weak algorithm, a valid certificate that is not self-signed | TLS 1.2 and 1.3 only, with forward secrecy and authenticated ciphers | A certificate from MCI's internal authority for every address | partly |
| F2 (4) | Secrets hashed or encrypted, none in code; keys with an owner and an end; the end of a certificate watched | Passwords Argon2id, tokens SHA-256, authenticator secrets under a key outside the database. A client's secret ends after a year. **Both ends are watched**: a notice and an alert a month before (ADR-029, ADR-042) | - | met |
| F3 (3) | Backups encrypted; masking or made-up data outside production; exports controlled | Backups are encrypted once a key is set, always on OpenShift (ADR-042). Made-up data for tests (`Sqm.Synthetic`). Exports: A10 | The key on the department server is the owner's to set | partly |

## G - Change

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| G1 (5) | A request with its risk, approval, date, who does it and the way back | A release is a merge request in the deployment repository, which holds all of these; the way back is to revert it | MCI's change board, by its own process | partly |
| G2 (4) | Tried first in an environment apart: network, accounts, passwords | dev, uat and prd are separate namespaces with separate secrets, on separate clusters | - | met by design |
| G3 (4) | Code review, static and dependency analysis, a dynamic test; no critical finding in a release | Warnings are errors with .NET's security analysers; both package lists are checked for known vulnerabilities in MCI's pipeline and monthly; every change is a reviewed pull request | The dynamic test is the office's, in uat | partly |
| G4 (3) | No change by hand in production that is not recorded | ArgoCD shows any difference from Git. Work by hand happens in one kind of pod, which ends by itself (`maintenance`) | - | met by design |

## H - Backup

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| H1 (5) | Automatic, by an agreed RPO and RTO; one copy elsewhere; checked | Daily, read back in full, with a checksum, and a notice when one fails or is late (ADR-029) | **No copy elsewhere**, and no RPO or RTO: `09-…` §3 has a proposal | gap: owner |
| H2 (5) | A restore tried every year, every quarter for what matters most, with the time it took | Rehearsed for the operational database (E2). A quarterly rehearsal of everything is built and off (`06-…`) | The place for the copies; then the first timed rehearsal | partly |
| H3 (4) | The systems that matter named, with their RPO and RTO | `09-…` §3 | The owner's approval | partly: owner |

## I - Assets, data and contracts

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| I1 (5) | The service in the asset register: owner, importance, dependencies, environment, state of support | `08-…` §1 and §7 hold what the register asks for | The entry | MCI |
| I2 (3) | Data classed; a list of the sensitive data of each service, and how each class is protected | `08-…` §5 | The class of each kind, by MCI's policy | partly |
| I3 (4) | Contracts with security clauses; contractors reviewed | - | - | MCI |

## J - Incidents

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| J1 (4) | A procedure with severities, roles and reporting; the times of the last five | `09-…` §2 | The names; the office's approval | partly |
| J2 (3) | The cause found, the correction tracked | `09-…` §2. Faults so far are written up with their cause where they were fixed (`docs/`, `CLAUDE.md`) | - | partly |

## K

One office's own systems only: not applicable.

## L - Capacity

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| L1 (4) | A table for each service: what is measured, where, by whom, the thresholds and what is done at each | `09-…` §1, with a rule behind every threshold (`deploy/monitoring/capacity-rules.yml`) | The names | partly |
| L2 (3) | A plan of at most two years, reviewed each quarter | `09-…` §1 | The review | partly |
| L3 (3) | A load test before going live; limits; logs and backups that cannot fill a disk | Every query has a budget of rows, memory and time; a person runs two at a time; sign-in is limited by address. Logs turn over, the newest seven backups are kept | **No load test with many people at once** has been run: in uat, with made-up data | partly |

## M - Continuity

| Row | It asks for | Quadrasense | To do | |
|---|---|---|---|---|
| M1 (5) | An approved plan for a disaster: when it starts, who, the steps, the contacts; the single points of failure and what covers each | `09-…` §3 | **Each database is one server**, and nothing copies data to the second site: the largest open decision (`03-…` §5) | gap: owner |

---

## What it comes to

Nothing here is a surprise next to `04-…`. What is left falls into three kinds.

**No engineering closes these without a decision**; they are in `README.md`, "Decisions needed", with a
recommendation each:

1. **A5** - the central directory, or an accepted risk.
2. **H1**, **H3** and **M1** - a copy of the data elsewhere, the agreed times, and the second site.
3. **A4** - password expiry, history and complexity, which the form asks for by name.
4. **D4** - ClickHouse's version, which its maker no longer supports.

**These are built and wait for somebody at MCI**: **C1** and **C3**, the SOC's collector and who answers its
alerts; **D1**, the first scan.

**This one is being built**: **A3**, the access review.
