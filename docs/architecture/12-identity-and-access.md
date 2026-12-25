# Identity and access

How authentication, authorisation and audit are built, and how to operate them. The *why* is in
`docs/adr/ADR-006-authentication-and-access-control.md`; this is the working document.

---

## 1. The shape of it

```
browser ──cookie──▶ SessionAuthenticationHandler ──▶ auth.session ⋈ auth.user_account
                              │                            │
                              │                            └─▶ effective permissions (one query)
                              ▼
                    PermissionAuthorizationHandler ──▶ 200 / 401 / 403
                              │
                              └─ on 403 ──▶ audit.event (outcome = 'denied')
```

Three tables carry the state, one view reads the trail:

| | |
|---|---|
| `auth.permission` | The catalogue, extended by migration: 33 rows on 2026-11-27 |
| `auth.role`, `auth.role_permission` | Named sets of permissions |
| `auth.user_account`, `auth.user_role`, `auth.user_permission` | People, their roles, and per-user overrides |
| `auth.session` | Live sessions, addressed by the SHA-256 of a cookie value |
| `audit.event` + view `audit.event_log` | What happened, merged with the import platform's own trail |

## 2. The authorisation rule

```
effective = (union of role permissions ∪ direct grants) − direct denies
```

Deny wins, always. It is written once as SQL — `IdentitySql.GrantedPermissionCodes` — and used by
the request pipeline, the user detail page and the last-administrator guard, so the permissions
rendered on screen cannot disagree with the ones enforced. An integration test asserts the C# and
SQL forms produce the same set for a user holding a role, a direct grant and a direct deny at once.

### The permissions

| Category | Code | What it allows |
|---|---|---|
| Analytics | `dashboard.view` | Aggregate figures and breakdowns |
| | `lookup.subscriber` | Resolve one MSISDN to its SIMs and handsets |
| | `data.export` | Download results as a file |
| | `lookup.imsi` | Resolve one SIM, by full IMSI or a prefix of ten digits or more |
| | `identifier.reveal` | See MSISDN, IMSI and IMEI in full rather than masked |
| | `device.view` | The Devices catalogue: models, capabilities, populations. Names nobody |
| | `lookup.imei` | Resolve one handset to the SIMs and numbers bound to it |
| | `device.identifiers` | Page through **every** identifier bound to a device model. Bulk |
| Reference data | `device.image.manage` | Upload or replace a device photograph |
| Imports | `import.view` | The Import Center |
| | `import.upload.sqm` / `import.upload.tac` | Submit a file |
| | `import.reprocess`, `import.cancel`, `import.delete` | Act on a job. `import.reprocess` also lets a file held at the gate in, or refuses it (ADR-039) |
| | `tac.activate`, `tac.rollback` | Change what the product believes about devices |
| Administration | `user.view` / `user.manage` | See / change accounts |
| | `role.view` / `role.manage` | See / change roles |
| | `audit.view` | Read the trail |
| | `integration.manage` | Register the systems that call the integration API, choose their scopes, rotate their secrets (ADR-024). Dangerous |
| | `system.admin` | Everything not covered by a narrower one |

Seeded roles:

| Role | Permissions |
|---|---|
| **Viewer** | `dashboard.view`, `import.view`, `device.view` |
| **Analyst** | + `lookup.subscriber`, `lookup.imsi`, `lookup.imei`, `device.identifiers`, `identifier.reveal`, `data.export` |
| **Data Operator** | + both uploads, `import.reprocess`, `import.cancel`, `lookup.imei`, `device.image.manage` |
| **Auditor** | `dashboard.view`, `device.view`, `import.view`, `planning.view`, `risk.view`, `user.view`, `role.view`, `audit.view` - reads, changes nothing, and looks up no subscriber (ADR-027) |
| **Administrator** | all 34 |

The table above is the catalogue as ADR-006 built it; the features since added their own - dashboards
(`dashboard.create`, `.edit`, `.share`, `.manage`), Explorer (`explorer.query`), planning, risk,
campaigns and notes (`note.write`). `auth.permission` is the list, and each feature's ADR says why its permission exists.

Data Operator does **not** hold `tac.activate`. That is decision D4 of the import platform —
operator imports, administrator activates — and it corrects the table in
`04-security-model.md` §3, which predates it.

**`data.export` no longer takes identifiers out by itself** (2026-12-23, ADR-038). A file that names numbers, SIMs or handsets is asked for with
a reason, 10,000 rows a person a day; above that, and for every campaign list, somebody else with `campaign.approve` decides. That permission's
name on screen is now *Approve identifier exports*. Aggregates and masked lists are exported as before.

`lookup.imsi` is separate from `lookup.subscriber` because the two answer different questions for
different people: *which handset is this SIM in* is SIM operations, *which SIM does this person
have* is subscriber support. Neither implies the other, and an organisation can now grant one
without the other.

`device.identifiers` is separate from `lookup.imei`, and that is the sharpest line in the
catalogue. Resolving one IMEI exposes one person's handset; listing a device model's identifiers
exposes everybody who owns that model - 208,895 handsets for the most populous one. They read the
same table and they are not the same act. It is also the first grant where **Data Operator is
deliberately narrower than Analyst**: getting files in and marts rebuilt needs no list of two
hundred thousand people's handsets.

`device.view` goes to every role including Viewer, because it is the product. A reader who can see
"Samsung 43.2%" on the dashboard and cannot open Samsung has been given a chart and denied the
thing it is about.

`identifier.reveal` is the masking switch. Without it the API returns redacted identifiers and the
raw values are never in the response — see `04-security-model.md` §2. It is granted to every role
that could already see them, so nothing a user could do yesterday stopped working; what is new is
that it can be taken away from one person, and that a new role starts without it.

These two were added by `db/operational/migrations/004_imsi_search_permissions.sql` and are the
demonstration that the catalogue really is extensible by INSERT: no enum widened, no type altered,
and no frontend deployed for them to appear in the permission matrix and be grantable.

### Adding a permission

1. `INSERT` into `auth.permission` in a new migration, and grant it to whichever roles should have it.
2. Add the constant to `Sqm.Application.Identity.Permissions`.
3. Require it on the endpoint: `.RequireAuthorization(PermissionPolicyProvider.Prefix + Permissions.NewThing)`.
4. Add it to `Permission` in `frontend/src/features/auth/useAuth.ts` if the UI needs to hide anything.

Steps 1 and 2 are checked against each other by a test that reads the real database. Step 3 is
checked by a test that enumerates the router. Step 4 is not checked, and does not need to be:
getting it wrong hides a button.

## 3. Sessions

| | Value | Where |
|---|---|---|
| Cookie | `__Host-sqm_session`, HttpOnly, Secure, SameSite=Strict | `Auth:Session:CookieName` |
| Idle timeout | 8 hours | `Auth:Session:IdleTimeout` |
| Absolute timeout | 24 hours | `Auth:Session:AbsoluteTimeout` |
| Touch interval | 1 minute | `Auth:Session:TouchInterval` |
| "Remember me" | 7 days, in place of both limits | `Auth:Session:RememberedLifetime` |
| Ended sessions retained | 30 days | `Auth:Session:RetainEndedSessionsFor` |

**The administrators change the idle and absolute timeouts and "remember me" on the Security page**
(ADR-030): the sign-in policy, `auth.sign_in_policy`, one row, every change audited before and after.
The values above are where it starts, and what applies where there is no row. "Remember me" can be
switched off there, and the sign-in page then does not offer it.

The cookie carries 256 bits of CSPRNG output and nothing else; the database stores its SHA-256, so
a dump of `auth.session` does not hand the reader live sessions.

A session cookie has no lifetime and dies with the browser. "Remember me" gives it a `Max-Age` of
exactly the remembered session's lifetime, and gives the CSRF cookie the same one: a session cookie
that outlives its CSRF cookie refuses the next sign-in. The session's row says `remembered`;
everything else about it is the same.

**A request nobody asked for leaves the idle window alone** (ADR-027). Every request the page sends while
its tab is hidden, or more than a minute after the person last pressed, clicked, scrolled or touched,
carries `X-Background-Request: 1`, and the session is not touched for it - so a dashboard refreshing on
its own at an empty desk still signs out after the idle timeout. Judged by presence, not by a list of
polling queries, which the next polling query would forget to join. The header is the page's word, not
proof: leaving it off only keeps one's own session alive.

**Sessions are revoked** — not merely left to expire — on deactivation, password change, password
reset, recovery, turning two-step sign-in on, an administrator's explicit revocation, and "sign out
everywhere". A sign-in half way through its second step goes with them. Deactivation does it in
the same transaction as the account change: an account disabled in one transaction and signed out
in another has a window, short but real, in which it is disabled and still working.

`SessionSweeper` deletes sessions that ended more than 30 days ago, every six hours. Nothing
depends on it running — expired sessions are already unusable — it only keeps the table bounded.

### CSRF

A non-`HttpOnly` `__Host-sqm_csrf` cookie, echoed in `X-CSRF-Token` on every POST/PUT/PATCH/DELETE
that carries a session cookie, compared in constant time. `SameSite=Strict` covers the realistic
cases; this closes the edges it does not (an older browser, a same-site subdomain).

The SPA does this automatically in `api/client.ts`. **Anything calling the API by hand has to send
it too** — see §7.

## 4. Passwords

Argon2id, m=19 MiB, t=2, p=1, measured at **79 ms** per verification (ADR-006 has the table).
Stored as a PHC string, so raising the work factor later rehashes on next sign-in rather than
locking anyone out.

Policy, following NIST SP 800-63B: minimum 12 characters, no composition rules, **no scheduled
expiry**, and a rejection if the password contains the user's name or username.

Lockout: 5 consecutive failures, then 1 minute doubling to a 15-minute ceiling. Per-account only —
per-IP is the control for an internet-facing deployment, and on an internal network it mostly
locks out an office behind one NAT address.

**Both are the sign-in policy's** (ADR-030), changed on the Security page within fixed bounds: the minimum
length (10-64), the lockout's threshold (3-10) and its first and longest lock (1-60 minutes). It adds two
rules other MCI systems apply, **present and off**: a password that expires after a number of days (30-365),
which sends its owner down the same forced-change path as an administrator's reset, and a history that
refuses the last few passwords (1-12), kept as the Argon2id hashes they were stored as, in
`auth.password_history`. NIST's advice against expiry is why they ship off. Every change to the policy is
audited with the values before and after (`system.sign_in_policy.update`).

A missing username costs the same time as a wrong password, because the login path runs a real
Argon2 derivation against a throwaway salt either way. Measured over the running API: **176 / 162 /
179 / 136 ms**, existing account and non-existent account interleaved.

The login endpoint is additionally rate-limited to **6 attempts per minute per address**. That is
not about guessing — the lockout handles that — it bounds the memory an unauthenticated caller can
make the server allocate, since each attempt costs 19 MiB.

**The Persian captcha** (ADR-026, MCI red line §2-3 row 3): after three failed sign-ins from an address
or for a name within fifteen minutes, the next attempt must answer a picture of five Persian characters,
checked *before* the password - a wrong answer never counts towards the lockout and never costs an
Argon2 verification. Recovery asks for it after five wrong codes. Pictures and failures are kept in
PostgreSQL as hashes (`auth.captcha_challenge`, `auth.sign_in_failure`); a picture lives ten minutes and
is answered once.

### Getting back in, and the second step

ADR-022 has the reasoning; this is what exists.

| | |
|---|---|
| A one-time code | Six digits, ten minutes, void after five failures, one use, Argon2id at rest (`auth.one_time_code`, `Auth:Recovery`) |
| Sent to | A **proved** contact only: `email_verified_at`, `phone_verified_at`. Proving one takes the password and a code; changing it clears the proof |
| Sent by | E-mail over SMTP. SMS through MCI's Bulk Sender, which carries PI's short code (ADR-032); else over SMPP 3.4 to an SMSC; else to an HTTP gateway. Each is off until configured |
| Limits | Six requests a minute per address; one code a minute and five an hour per account |
| `POST auth/recovery/start` | Looks at no account. Queues the request and answers 202 with no body, for everyone |
| `POST auth/recovery/complete` | One hash on every failing path, one answer for all of them. Success sets the password, lifts any lockout, ends every session and tells the owner. It signs nobody in |
| The second step | An authenticator app (RFC 6238), and ten single-use recovery codes. `auth.user_two_step`, `auth.user_recovery_code` |
| Between the steps | A ticket, not a session: five minutes, five attempts (`auth.sign_in_challenge`). A wrong code counts towards the lockout. **Bound to the address that gave the password**: a code from another one voids the ticket, and is audited as a failed sign-in, `second_step_from_another_address` (ADR-027) |
| The secret | AES-256-GCM under `Auth:TwoStep:SecretKey`, bound to the user id. Outside Development the API refuses to start without the key while the second step is required |
| Required | **For every account** (`Auth:TwoStep:RequiredForEveryone`, on; ADR-027, the owner's decision of 2026-11-26). An account without an authenticator sets one up at its next sign-in, held back like a forced password change. With the setting off, a role can demand it (`auth.role.two_step_required`) |
| Lost the phone | A recovery code, or an administrator's reset (`user.manage`, never on oneself) |

A code by SMS or e-mail is not offered as a second step, on purpose: that phone and that mailbox can
already reset the password, so one person holding them would hold both factors.

Every step is audited under `auth.recovery.request`, `auth.recovery.complete`, `auth.contact.verify`,
`auth.two_step.enable`, `auth.two_step.disable`, `auth.two_step.recovery_codes`, `user.two_step.reset`
and `role.two_step`; a second step is part of `auth.login`.

## 5. Audit

Everything is in `audit.event_log`, which unions `audit.event` with `imports.import_audit`.

Recorded: sign-in (success, failure with reason, lockout, deactivated), sign-out, session
revocation, password change and reset, user create/update/activate/deactivate, role assignment,
permission override, role create/update/delete, role permission changes, subscriber lookup, and
**every 403**.

Role and permission changes record **before and after**, plus the added and removed sets. "Roles
are now Viewer" does not tell a reviewer that Analyst — and with it subscriber lookup — was taken
away, which is the half that matters.

**Identifiers are never written into an audit detail.** A subscriber lookup is recorded as who,
when, and how many results. Masking is off by product-owner decision, which makes this log the
primary record of who saw whom; a log full of MSISDNs would be a second copy of the data it exists
to protect.

### Append-only, verified

`db/operational/grants/003_least_privilege.sql` gives the application role INSERT and SELECT on the
audit tables and nothing else:

```
INSERT INTO audit.event ...      -> 1 row
UPDATE audit.event SET ...       -> ERROR: permission denied for table event
DELETE FROM audit.event          -> ERROR: permission denied for table event
UPDATE imports.import_audit ...  -> ERROR: permission denied for table import_audit
CREATE TABLE auth.evil (x int)   -> ERROR: permission denied for schema auth
```

`AccessControlTests.The_application_role_cannot_rewrite_or_delete_audit_history` asserts this
against the running database, connected as that role.

### Sealed, and sent to the SIEM

The database's owner can still rewrite a table, so the trail does not rest on grants alone (ADR-028):

| | |
|---|---|
| The chain | Each entry, in order, sealed with HMAC-SHA256 over its content and the previous seal, under a key derived (HKDF) from `Auth:TwoStep:SecretKey` - which the database does not hold. `audit.seal`, checked in `audit.chain_check`; a sealer in the API, every 5 seconds |
| The check | Every hour, and on demand from the Audit page (`audit.view`): an edited, deleted, inserted or reordered entry breaks the chain at that entry. A break raises a notice to every administrator and shows at the top of the Audit and Security pages |
| stdout | Every sealed entry is written to the API's log as it is sealed, so the platform's log collection holds a copy too |
| The SIEM | Syslog to the SOC's collector: TLS by default, RFC 5424 or JSON, from a cursor, so an outage is caught up rather than skipped; resend from any entry (`system.admin`). Off until `Audit:Syslog:Host` is set (`SQM_SYSLOG_*` in `deploy/compose`); after 15 minutes failing, the administrators are told |

## 6. Operating it

### First run on a fresh database

```bash
dotnet run --project backend/src/Sqm.Migrator -- --target postgres --dir db/operational/migrations
```

```bash
psql -U sqm -d sqm -v app_password="a-strong-password" -f db/operational/grants/003_least_privilege.sql
```

```bash
SQM_BOOTSTRAP_PASSWORD='...' dotnet run --project backend/src/Sqm.Migrator -- --create-admin --username admin --display-name "System Administrator"
```

The bootstrap refuses to run if any active user can already manage users and roles. It reads the
password from stdin or `SQM_BOOTSTRAP_PASSWORD`, never from an argument — arguments appear in shell
history and in the process list.

Then sign in and create the rest from the Users page.

### Locked out of administration

The guard makes this very hard: every change to users, roles or grants checks, inside the same
transaction, that at least one active user still holds `user.manage` and `role.manage`, and rolls
back if not. If it happens anyway — by direct database access — recovery is:

```sql
INSERT INTO auth.user_role (user_id, role_id)
SELECT u.id, r.id FROM auth.user_account u, auth.role r
WHERE u.username = 'admin' AND r.code = 'administrator'
ON CONFLICT DO NOTHING;
```

run as the owner, not as `sqm_app`.

**When nobody can sign in to administer** - the last administrator's password or phone lost - the
break-glass reset runs on the server, where the owner's credentials already are (ADR-027):

```bash
cd /opt/quadrasense/current/deploy/compose
docker compose run --rm migrate dotnet Sqm.Migrator.dll --reset-password --username <name>
docker compose run --rm migrate dotnet Sqm.Migrator.dll --reset-two-step --username <name>
```

On OpenShift the same two run in the `maintenance` job, `deploy/openshift/README.md`. (Until 2026-12-25 compose never
handed these words to the program and answered with `dotnet`'s help: a release older than that needs
`--entrypoint dotnet` before `migrate`, and then only `Sqm.Migrator.dll …`.)

The password is typed, never an argument; it must meet the policy and be changed at the next sign-in. The
account is unlocked and every session ended, and the audit names `command line` as the actor. The Users
page warns while fewer than two active accounts can manage users and roles. There is no such route in the
API: an unauthenticated way to reset an administrator would be the backdoor the bootstrap avoids.

### A user cannot sign in

| Symptom | Cause | Fix |
|---|---|---|
| "Incorrect username or password" | Wrong password, no such account, or **deactivated** — the message is identical on purpose | Check the Users page |
| "Too many failed attempts" | Locked. Clears itself within 15 minutes | Unlock on their detail page |
| A "Security check" picture appears | Three failed sign-ins from their address or for their name in 15 minutes (ADR-026) | Type the characters, or use the on-screen keyboard; it stops being asked 15 minutes after the last failure |
| Signs in, then everything is refused | A password change is pending, or the authenticator is not set up yet | They must complete it; the app sends them there |
| "Sign in again": the code was right | The code came from another address than the password - a VPN or proxy that changed between the two | Sign in again from one address; the audit records `second_step_from_another_address` |
| Lost their phone | - | A recovery code; or an administrator resets the second step on their page; or, for the last administrator, the break-glass reset |
| Signed out unexpectedly | Password changed elsewhere, deactivated, or an administrator revoked sessions | The audit log says which |

### Turning on TLS

`Auth:Session:RequireSecureCookies` is `true` by default and `false` only in
`appsettings.Development.json`. When false the `__Host-` prefix is dropped too — a browser rejects
a `__Host-` cookie that is not Secure, silently, with no error a developer can act on.

### If this ever faces the internet

In order of importance: add per-IP lockout, drop the idle timeout to 30–60 minutes and shorten or switch
off "remember me" - both on the Security page now. Every account already has a second step. ADR-006,
ADR-022 and ADR-030 record why each is the way it is.

## 7. Calling the API without a browser

```bash
# Sign in; keep the cookie jar.
curl -s -c jar.txt -X POST -H 'Content-Type: application/json' \
     -d '{"username":"admin","password":"..."}' \
     http://localhost:5202/api/v1/auth/login

# Reads need only the session cookie.
curl -s -b jar.txt http://localhost:5202/api/v1/dashboard/kpi

# Writes must also echo the CSRF cookie in the header.
CSRF=$(grep -v '^#' jar.txt | grep sqm_csrf | awk '{print $7}')
curl -s -b jar.txt -H "X-CSRF-Token: $CSRF" -X POST ... 
```

A write without the header returns 403 with a body that says exactly this.

**Another system does not sign in at all.** The estate's systems - Lodestone, Tessera - reach PI through the
integration API, `/api/integration/v1`, with OAuth 2.0 client credentials PI issues: a registered client, a
15-minute bearer token, scopes instead of permissions (ADR-024). Its routes take no session, and a token opens
none of the routes above. An administrator with `integration.manage` registers a client at
`/api/v1/integration/clients`; see `docs/integration/PI-API-ARCHITECTURE.md` §8.

## 8. What is not built

- **LDAP / Active Directory.** The seam is `IPasswordAuthenticator`, and `auth.user_account` already
  carries `provider` and `external_id`. Adding it is one implementation plus a group-to-role mapping.
- **OIDC.** Deliberately not behind that interface — a redirect flow never sees a password. It adds
  a callback endpoint that maps a subject claim onto `external_id` and then creates a session
  through the same `ISessionStore`.

## Related

- `docs/adr/ADR-006-authentication-and-access-control.md` — the decisions and their evidence
- `docs/architecture/04-security-model.md` — the wider control set
- `db/operational/migrations/003_identity_and_access.sql` — the schema, with its reasoning
- `db/operational/grants/003_least_privilege.sql` — the grants that make the audit log evidence
