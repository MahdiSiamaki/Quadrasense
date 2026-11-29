# ADR-027: Sign-in, hardened - an authenticator for everyone, and the ways back

**Status:** Accepted, 2026-11-27.
**Decided by:** the owner, on 2026-11-26: every security mechanism of Ganjineh, another system of the estate,
built into Quadrasense, the red lines always taking precedence; the authenticator mandatory for every account,
its key generated on the server. Phase 1b of that work; the captcha (ADR-026) was phase 1a.

## Context

Sign-in already had its controls: Argon2id, the lockout, rate limits, sessions that can be withdrawn, a
second step with an authenticator app (ADR-006, ADR-022) and the Persian captcha (ADR-026). Set against
Ganjineh, six things were missing or weaker:

| | Ganjineh | Quadrasense before |
|---|---|---|
| Authenticator | Mandatory for every account | Optional; a role could demand it, none did, and the VM had no key |
| The second step | Belongs to the address it was given to | A ticket that worked from anywhere for five minutes |
| Idle sign-out | A poll does not count as activity | Every request rolled the idle window, so an open tab that polled kept its session to the 24-hour ceiling |
| The way back | Reset an account from the container | Only `--create-admin`, which refuses once an administrator exists |
| Auditor | A built-in role: every page and the log, changes nothing | Viewer, Analyst, Data Operator, Administrator |
| One administrator left | Kept, and warned about | Kept (`LastAdministratorException`), never warned about |

## Decision 1: an authenticator for every account

`Auth:TwoStep:RequiredForEveryone`, on by default. Every account, whatever its roles, sets up an authenticator
before it can do anything else; the role's own setting stays for a deployment that turns this off, and the
role page shows it as required for everyone while this holds.

- **It needs the key.** The authenticator's secrets are sealed under `Auth:TwoStep:SecretKey`. Without one
  nothing can be set up and nothing would be demanded, so **outside Development the API refuses to start**
  with this on and no key - it would otherwise run without the second step while every account was told it
  had one. Development warns instead: a laptop's database is never given a key in source control.
- **The key is generated on the server** (`openssl rand -base64 32`, `SQM_TWO_STEP_KEY` in the server's
  `.env`), never in the repository or a conversation, and kept with the backups of that file, apart from the
  database's: a stolen database backup must not carry it.
- Turned on, every existing account is asked to set one up at its next sign-in. Nobody is locked out: the
  password still works, and the setup page is the one page open to them until it is done.

## Decision 2: the second step belongs to one address

The ticket records the address the password came from (`auth.sign_in_challenge.ip`). Presented from any other,
**the ticket is void** - deleted, not merely refused - and the attempt is audited as a failed sign-in
(`second_step_from_another_address`, with the address the password came from).

- No code is looked at, so whoever holds a leaked ticket learns nothing and costs the account no attempt; the
  person it belonged to types the password again.
- Compared as `inet`, after the same normalisation as every stored address, so `::ffff:10.0.0.5` (how
  Kestrel reports an IPv4 client on a dual-stack socket) is `10.0.0.5`.
- Behind nginx the address is the client's (forwarded headers, `deploy/compose`). A person whose address
  changes within the five minutes - a VPN reconnecting - enters the password again; on an internal network
  that is rare, and the cost of it is one more password.

## Decision 3: a request nobody asked for leaves the idle window alone

The page sends `X-Background-Request: 1` on every request made while the tab is hidden, or more than a minute
after the person last pressed a key, clicked, scrolled or touched; the server answers it as any other and
does not move the idle window.

- **Judged by presence, not by a list of polling queries.** A list is what the next polling query forgets
  to join. Here every request is judged the same way (`frontend/src/api/activity.ts`).
- Returning to the tab counts as presence, so what vue-query refetches on focus keeps the session awake.
- **It is the page's word, not proof.** Whoever holds the cookie can leave the header off; that is what the
  absolute limit (24 hours) is for. The control is for the unattended desk, which is the threat the idle
  timeout exists for (ADR-006).

## Decision 4: the way back - a break-glass reset from the server

```
docker compose run --rm migrate dotnet Sqm.Migrator.dll --reset-password --username <name>
docker compose run --rm migrate dotnet Sqm.Migrator.dll --reset-two-step --username <name>
```

(Run from `/opt/quadrasense/current/deploy/compose`; with `-T` and the password on stdin when scripted.)

- **Why it is safe to have:** it runs only where the database's owner credentials already are. It gives
  nobody a power they did not hold - they could write an UPDATE - and makes the way back the same every time.
- **The same rules as the application:** the password policy; must be changed at the next sign-in; the account
  unlocked; every session ended. `--reset-two-step` removes the authenticator and recovery codes, and the
  next sign-in sets up a new one.
- **Audited**, naming `command line` as the actor (`user.password.reset`, `user.two_step.reset`).
- The password is read from stdin or `SQM_BREAKGLASS_PASSWORD`, never from an argument, which shell history
  and process lists keep (as `--create-admin`).
- A deactivated account is refused: activating an account is an administrator's decision, and the guard
  keeps an active administrator in existence.

## Decision 5: an Auditor role

A fifth system role, `auditor`: every permission ending in `.view` - dashboards, devices, imports, planning,
risk, users, roles, the audit log - and nothing else. **It changes nothing, and it looks up nobody**: no
lookup, no `identifier.reveal`, no Explorer, no export. An auditor reads the record of who looked up whom and
cannot look anybody up. Its permissions stay editable, as every system role's are.

## Decision 6: a warning while one administrator is left

`GET /api/v1/users/administrators` counts the active accounts that hold **both** `user.manage` and
`role.manage`, by the same effective-permission rule the session resolves with (a direct deny beats any
grant). The Users page warns while that is fewer than two: if that one person loses their password or phone,
nobody in the application can let them back in, only the break-glass reset.

## Rejected

- **A list of polling queries marked as background:** forgotten by the next one.
- **A ticket bound to the browser rather than the address** (a cookie): the ticket is already only in the
  page's memory; what leaks it - a proxy log, a page's script - leaks a cookie as easily.
- **A break-glass endpoint in the API:** an unauthenticated route that resets an administrator is the
  backdoor the bootstrap command was built to avoid (ADR-006).
- **Auditor with the lookups:** the record of lookups is the audit; reading subscribers is another job.

## How it was proved

- **Tests:** `TwoStepTests` (the ticket from another address void and audited; two spellings of one address;
  every account as shipped), `SignInHardeningTests` (the Auditor's effective permissions; the administrator
  count across deactivation, a direct deny, direct grants and one of the two; break-glass for a password, for
  the authenticator, for a name in other case, refusing a weak password, an unknown or a deactivated account),
  `SignInHardeningEndpointTests` (an account with no role held back until it sets up; switched off for a test
  copy; the idle window untouched by a background request and rolled by the person's; the API refusing to
  start outside Development without the key); in the frontend, `activity.spec` and `UsersPage.spec`.
- **Faults put back, each caught:** in the backend, background requests touching the window, a ticket
  accepted from another address, addresses compared unnormalised, sessions and the status ignoring the
  everyone switch, the API starting without the key, administrators counted when inactive or holding one of
  the two, break-glass waking a deactivated account or matching names case-sensitively; in the frontend, the
  header never sent, a hidden tab counted as present, the warning shown only at none.
- **A test that broke the development database, fixed.** Proving the last-administrator guard,
  `AccessControlTests` counted the administrators and, finding one, tried to deactivate it, expecting a
  refusal. Another test created an administrator in between, the guard rightly let it through, and the
  laptop's administrator was deactivated with eleven sessions ended (2026-11-27, found while building this).
  The guard is now proved inside a transaction that is always rolled back; no test commits a change to an
  account it did not create.
