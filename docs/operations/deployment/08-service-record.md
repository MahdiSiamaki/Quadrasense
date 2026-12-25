# Quadrasense: the service's record

**Status:** written 2026-12-25. What MCI's security office and its auditors ask to see about a service, in one
place: the identification document and the traffic map (red lines §2-3 row 1), and the lists the ISMS checklist
asks for (`07-…`: A1, A6, B2, B5, C1, C3, D4, I1, I2). Reviewed every June and December, and whenever a release
changes one of the lists.

Names of people, addresses and ticket numbers are **not** here, because this repository is public. The copy that is
handed over fills them in where it says *to fill in*.

---

## 1. What it is

| | |
|---|---|
| Service | Quadrasense, the Primary Inventory (PI): the operator's record of which number is on which SIM in which handset, and everything read from it - dashboards, Explorer, planning, risk signals, campaign lists, an API for other systems (`docs/architecture/20-estate-landscape.md`) |
| Owner | *to fill in* |
| Who runs it | *to fill in*: at least two people |
| Who uses it | People of the operator, by name, from the internal network. No customers, nothing on the internet |
| Importance | *to fill in*, by MCI's scale. What a stop means: nobody can look anything up or read a figure; **no call, SIM or network function depends on it** |
| What it depends on | The operator's daily file of changes, GSMA's device catalogue. Nothing else to answer a question; mail, SMS and the SOC's collector only to tell somebody something |
| What depends on it | The systems registered as clients of its API (section 3) |
| Environments | `dev` and `uat` on the non-production cluster, `prd` at the main site, `prd` at the recovery site (`03-…` §1a). Before them, the department's server (`02-…`) |
| Parts | A web server, the API, an import worker, ClickHouse, PostgreSQL: `docs/architecture/` for each, `03-…` §2 for how they run |
| Where it is described | `README.md`, `docs/architecture/`, one decision a file in `docs/adr/` |

## 2. Who may do what

Rights belong to roles and roles to people. A right given to one person beside a role is possible, shown on that
person's page and in the audit trail. The list below is the five built-in roles as they are installed; roles of
your own are added in Settings, Roles. **Which people hold which role is not in the repository**: Settings, Users.

| Right | Viewer | Analyst | Data operator | Administrator | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|
| *Read* | | | | | |
| See dashboards · `dashboard.view` | ● | ● | ● | ● | ● |
| See device models · `device.view` | ● | ● | ● | ● | ● |
| See imports · `import.view` | ● | ● | ● | ● | ● |
| See planning · `planning.view` | ● | ● | | ● | ● |
| See risk signals · `risk.view` | | ● | | ● | ● |
| Ask questions in Explorer · `explorer.query` | | ● | ● | ● | |
| *Subscriber data - given for a reason, special access in the audit's sense* | | | | | |
| Look up a number · `lookup.subscriber` | | ● | ● | ● | |
| Look up a SIM · `lookup.imsi` | | ● | ● | ● | |
| Look up a handset · `lookup.imei` | | ● | ● | ● | |
| See identifiers in full · `identifier.reveal` | | ● | ● | ● | |
| List a model's handsets · `device.identifiers` | | ● | | ● | |
| *Take data out* | | | | | |
| Export · `data.export` | | ● | ● | ● | |
| Ask for a campaign list · `campaign.export` | | | | ● | |
| Approve somebody else's export · `campaign.approve` | | | | ● | |
| *Work* | | | | | |
| Make, change, share dashboards · `dashboard.create` `.edit` `.share` | | ● | ● | ● | |
| Write notes · `note.write` | | ● | | ● | |
| Choose device pictures · `device.image.manage` | | | ● | ● | |
| Upload, repeat, cancel imports · `import.upload.*` `.reprocess` `.cancel` | | | ● | ● | |
| *Administer - privileged access in the audit's sense* | | | | | |
| Delete an import · `import.delete` | | | | ● | |
| Switch the device catalogue · `tac.activate` `.rollback` | | | | ● | |
| Manage everybody's dashboards · `dashboard.manage` | | | | ● | |
| Users and roles · `user.manage` `role.manage` | | | | ● | |
| See users and roles · `user.view` `role.view` | | | | ● | ● |
| Register other systems · `integration.manage` | | | | ● | |
| Security settings, everything else · `system.admin` | | | | ● | |
| Read the audit trail · `audit.view` | | | | ● | ● |

An auditor reads everything about how the system is used and looks up no subscriber.

**Rules for accounts**

- One account a person, never shared. Everybody has an authenticator; the first sign-in sets it up.
- An account is made, changed and closed only on an approved request of the organisation's access system; the
  request's number goes into the person's display details or the access system's own record.
- Whoever administers and also works with the data has **two accounts**, and uses the administrator's only to
  administer.
- At least two administrators, no more than needed. The system warns when there is one.
- Somebody who leaves is closed the same day. Closing ends every session at that moment.
- A contractor's account is closed on the contract's last day. The system holds no end date yet: whoever opens the
  account keeps the date (`07-…` A9).

## 3. Accounts that are not people, and interfaces

No password below is in an image or in Git. Each is made on the machine it serves and lives in one place: the
server's `.env`, or the namespace's Secret `quadrasense`.

| Account | Where | Used by | May |
|---|---|---|---|
| `sqm` | PostgreSQL | migrations, grants, the maintenance pod | own the schema. Never used by the running application |
| `sqm_app` | PostgreSQL | API, worker | read and write what the application needs; not change a table, not rewrite the audit trail |
| `sqm_backup` | PostgreSQL | the daily backup | read; write its own record |
| `sqm_migrator` | ClickHouse | migrations | change tables of `sqm` |
| `sqm_ingest` | ClickHouse | worker | load and rebuild in `sqm`; change no table's shape |
| `sqm_app` | ClickHouse | API | read `sqm`; note which device catalogue is active |
| `quadrasense` | OpenShift | every pod | nothing: no role, no token |
| the registry's user | Nexus | the pipeline, and the clusters to pull | the project's images |

Owner of all of them: *to fill in*. Their passwords are changed every year and whenever somebody who knew one
leaves; how, without losing anything: `06-…` and `deploy/openshift/README.md`. **Two are never changed that way** -
the authenticator key and the backup key - because what they sealed must stay readable: a new one is added beside
the old (`06-…`, "Mounted secrets and rotation").

| Interface | Direction | Encryption | Who it is known by | Limits | Owner |
|---|---|---|---|---|---|
| The web pages and `/api/` | people → us | TLS | a person's session, after password and authenticator | sign-in attempts by address and account; two queries at a time a person | us |
| `/api/integration/v1` (ADR-024) | a system → us | TLS | OAuth 2.0 client credentials: a secret of its own that ends after a year, a token of minutes, scopes chosen by an administrator | addresses it may call from (optional today); rate; every call logged, refusals audited | the calling system's: *to fill in*, one line for each client |
| The operator's daily file | a person → us | TLS | a person with `import.upload.sqm` | size, format, a check before it enters (ADR-039) | *to fill in* |
| Metrics | the platform → us | inside the cluster | the network: only the platform's monitoring gets through | numbers only, no identifier | the platform |
| Audit trail to the SIEM (ADR-028) | us → SOC | TLS | the collector's certificate | - | the SOC. Off until it names a collector |
| Mail | us → relay | STARTTLS | an account of its own | codes and notices only | *to fill in*. Off |
| SMS through MCI's Bulk Sender (ADR-032) | us → Bulk Sender | **its documents give HTTP; ask for HTTPS** | an account of its own | codes and notices only | MCI. Off |

Not an interface: the databases. Nobody outside reads them (red line §2-1 row 9).

## 4. Network rules

Every connection of `03-…` §2, "Traffic flow", and no other. On OpenShift each is a NetworkPolicy, and
`OpenShiftManifestTests` fails when the two say different things. For the office's own form:

| From | To | Port | Encrypted | Why | Asked of |
|---|---|---|---|---|---|
| people, registered systems | the ingress address | TCP 443, and 80 which only redirects | TLS | the application | MCI, a network request |
| web | api | TCP 8443 | TLS, checked | every page asks it | ours |
| api, worker, migrations | clickhouse | TCP 8443 | TLS, checked | figures, imports | ours |
| api, worker, migrations, grants, backup, maintenance | postgres | TCP 5432 | TLS, checked | accounts, jobs, the audit trail | ours |
| api | web | TCP 8443 | TLS | reads when the web certificate ends | ours |
| the platform's monitoring | api, worker, clickhouse | TCP 9464, 9465, 9363 | no: numbers only, inside the cluster | metrics | ours |
| api, through the egress address | the SOC's collector; the mail relay; the Bulk Sender | theirs | TLS (SMS: ask) | audit trail, notices | MCI, a request each, once there is one |

Owner of every rule: *to fill in*. Reviewed every six months against what runs: `oc get networkpolicy`.

## 5. Sensitive data

| Data | Where | Whose | Class | How it is protected | Kept |
|---|---|---|---|---|---|
| Which number, SIM and handset belong together, since the first dump, with dates | ClickHouse; the uploaded originals | every subscriber | *to fill in*, by MCI's policy; ours: the highest the service holds | rights of section 2; look-ups, lists and exports audited; a reason, a limit and a second person for exports (ADR-038); nothing in an address or a log | for ever (the owner's decision: nothing can be asked for again) |
| Campaign lists | made when downloaded, not kept | subscribers | the same | a second person approves each | not kept |
| Accounts: name, e-mail, phone | PostgreSQL | staff | personal | rights; e-mail and phone shown to administrators | while the account exists |
| Passwords, codes, tokens | PostgreSQL | staff, systems | secret | hashed; an authenticator's secret encrypted | - |
| The audit trail | PostgreSQL; the SIEM | staff | confidential | nobody can rewrite it unseen (ADR-028) | for ever |
| Backups | the backup volume | all of PostgreSQL's | as the highest in it | encrypted with a key kept elsewhere | the newest seven |
| Device catalogue | ClickHouse | GSMA | licensed | - | every version |

**There is no call record, message, location or payment in the system**, and no key material: it may hold which key set
a card uses, never a key (`CLAUDE.md`).

Outside production the data is made up (`backend/src/Sqm.Synthetic`), every SIM on the test network of the ITU.

## 6. Events, and what the SIEM should raise

**Recorded in the audit trail** - who, when, from which address, what, about what, with which result - and sent to
the SIEM as syslog over TLS once there is a collector (`deploy/compose/siem/README.md` has the format). An identifier
looked up is never written into it, only that it was, and what kind.

| Kind the checklist names | Actions |
|---|---|
| Signing in and out | `auth.login` (succeeded, failed, refused while locked), `auth.logout`, `auth.captcha`, `auth.recovery.*`, `auth.two_step.*`, `auth.session.revoke*` |
| Accounts and rights | `user.create` `.update` `.activate` `.deactivate` `.unlock` `.roles.set` `.permissions.set` `.password.*` `.two_step.reset` `.sessions.revoke`, `role.*` |
| Configuration | `system.sign_in_policy.update`, `integration.client.*`, `tac.activate*`, `system.backup.restore*` |
| Access to sensitive data | `lookup.subscriber` `.imsi` `.imei`, `device.identifiers`, `explorer.query`, `risk.list` `.entity`, `planning.numbers`, `identifier.export.*`, `integration.inventory.*` |
| Data coming in | `import.*` |
| Refusals | `request.forbidden`, `integration.request.refused`, `integration.token.refused` |

Beside it, every container writes its own log to its output: nginx one line a request, the API and the worker as
JSON, both stores their errors. The platform collects those.

| What to raise | From | Our own warning | Answer within | Who |
|---|---|---|---|---|
| Many failed sign-ins, or one address trying many accounts | `auth.login` failed | notice, `QuadrasenseManyFailedSignIns` | 1 hour | *to fill in* |
| An account locked | `auth.login` refused | notice | working hours | |
| An administrator signs in out of hours | `auth.login` by a holder of `system.admin` | - | next morning | |
| Somebody becomes an administrator | `user.roles.set`, `user.permissions.set`, `role.permissions.set` | - | 1 hour | |
| The authenticator of an administrator is reset | `user.two_step.reset` | - | 1 hour | |
| The audit trail does not add up, or stops arriving | - | notice, `QuadrasenseAuditChainBroken`, `QuadrasenseAuditExportDown` | at once | |
| Identifiers taken out: many exports, or a large one | `identifier.export.download` | - | working hours | |
| Many look-ups by one person | `lookup.*` | *being built* (NF-25) | working hours | |
| A restore | `system.backup.restore` | - | at once, unless announced | |
| A client refused again and again | `integration.token.refused` | - | working hours | |

## 7. Software, and until when it is supported

Read from the makers' own pages on 2026-12-25. Reviewed with the monthly patches (`01-…`).

| Software | Version | Supported until | Plan |
|---|---|---|---|
| .NET | 10.0.16, long-term | November 2028 | patches monthly |
| PostgreSQL | 17.12 | 8 November 2029 | patches when they come (quarterly) |
| **ClickHouse** | **25.8.33.6** | **it no longer is**: its maker supports the last three releases and the last two long-term ones, 26.8 and 26.3 today | the upgrade to 26.8, once tried on a copy: README, "Decisions needed" |
| nginx | 1.30.9, stable | until the next stable line, about April 2027 | the newest of the stable line monthly |
| Node.js, building only | 24.24.0, long-term | April 2028 | patches monthly |
| Vue and the packages beside it | `frontend/package-lock.json` | each its own | `npm audit` monthly and in the pipeline |
| OpenShift, Red Hat's Linux | the platform's | the platform's | MCI |
| Ubuntu on the department's server | 26.04, long-term | 2031 | the department |

A version goes out of support with at least three months' notice in this table, or it is written into
`09-…` §3 as a risk with the date somebody accepted it.
