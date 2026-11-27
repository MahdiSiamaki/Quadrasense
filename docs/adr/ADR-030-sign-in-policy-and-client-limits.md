# ADR-030: A sign-in policy the administrators set, and limits on the systems that call the API

**Status:** Accepted, 2026-11-27.
**Decided by:** the owner on 2026-11-26: every security mechanism of Ganjineh, the red lines first; a sign-in
policy page with Ganjineh's knobs, starting at Quadrasense's values, password expiry and history present but
off. Phase 4 of that work.

## Context

Quadrasense's sign-in rules were configuration, fixed at deployment (ADR-006): sessions of 24 hours, idle
sign-out after 8, "remember me" for 7 days; a lockout after 5 failures, doubling from 1 minute to 15;
passwords of 12 characters or more, never expiring. Ganjineh puts the same kinds of rule on a page an
administrator changes. And its API clients carry an address allowlist and an expiring credential, where
Quadrasense's carried neither: a leaked secret worked from anywhere, for ever.

## Decision 1: the policy, one row, on the Security page

`auth.sign_in_policy` holds nine knobs, in Ganjineh's ranges where it has them, checked both by the API (field
by field, with why) and by the table's own constraints:

| Knob | Range | Starts at |
|---|---|---|
| A session lasts at most | 1-24 hours | 24 |
| Signed out after idling | 5-480 minutes, or 0 for never | 480 |
| "Remember me" lasts | 1-30 days, or 0 to not offer it | 7 |
| Locked after | 3-10 failures in a row | 5 |
| First lock / longest lock | 1-60 minutes, doubling, longest not shorter | 1 / 15 |
| Shortest password | 10-64 characters | 12 |
| Must be changed after | 30-365 days, or 0 for never | **0 (off)** |
| Earlier passwords refused | 1-12, or 0 for none | **0 (off)** |

- **Read by whoever reads the audit log** (`audit.view`, so an auditor sees it), **changed by `system.admin`**,
  and every change audited with what each knob was and what it became.
- **Every path reads it,** through `ISignInPolicyStore`, held in memory 15 seconds so a change reaches every
  replica within that and the database is asked once in that time: the password check and both second-step
  paths (the lockout), session creation and the idle roll-forward, the forced-change rule, every password
  validation (an administrator's reset, a person's own change, recovery). Session lengths apply to sessions
  started after a change; the lockout and idle sign-out apply at once.
- **Configuration is the fallback**, not a second source: a component built without the store (the command-line
  tools, the tests) applies what configuration says, which is what the migration's row starts at.

## Decision 2: expiry and history, present and off

NIST SP 800-63B advises against scheduled rotation - it produces `Summer2026!` followed by `Autumn2026!` - so
both start off, as the owner decided; a deployment that is told otherwise switches them on without a release.

- **Expiry** is not a written flag: a password older than the policy allows reads as one an administrator
  reset - the same forced-change path - computed where the session and the user page are read, so turning
  expiry off frees everyone at once.
- **History** keeps the hash a password had when it was replaced, only while history is on and only as many as
  it needs (the current password counts as one); turning it off deletes every kept hash - old hashes are a gift
  to whoever steals them, because people change one character between passwords. An administrator's reset is not
  checked against history (it is a temporary password) but the password it replaced is kept, so it cannot come
  back. Recovery checks history before the code is spent, so the person tries another password with it.

## Decision 3: an integration client may call from its own addresses, until its secret expires

- **`allowed_networks`** (CIDR; empty for anywhere, as before). A token is refused from outside, and so is
  every call with a token from outside: such a token has left the system it was issued to. An administrator
  types addresses or networks; a bare address is that one address, and a network with bits set past its prefix
  is refused rather than guessed at.
- **`secret_expires_at`**, a year after a secret is issued (`Integration:SecretLifetime`); existing secrets got a
  year from when they were set, so none expired on the day this deployed. Issuing a new secret starts a new year.
  The administrators are told two weeks before (ADR-029's notices), the API clients page marks it, and the metrics
  carry each secret's expiry for an alert rule.
- **The reason for each refusal** - Ganjineh's phrase - goes to the audit log, and to the caller **only once it
  knew the secret**: a guess is "invalid client" whatever the allowlist or the expiry says, so neither leaks to
  someone without the secret. A refused call is audited once per client and address in ten minutes, so a
  misconfigured system retrying all day leaves one line of evidence, repeated.

## Rejected

- **Policy in configuration only:** a change would need a deployment, and the owner asked for a page.
- **Expiry and history on by default:** against NIST SP 800-63B and the owner's decision.
- **History of every password ever:** kept hashes are a liability; only as many as the policy refuses.
- **An allowlist checked only when the token is issued:** a token is a bearer credential; it can leave.
- **Telling any caller why a token was refused:** the allowlist and the expiry would be readable without the secret.

## How it was proved

- **Tests:** `SignInPolicyTests` (18: the lockout's attempts and first lock from the policy; the shortest password;
  an old password forcing a change on the session and the user page, and freed when expiry is off; history as far
  back as asked and no further, and after it is lowered; the current password refused under history, nothing kept
  without it; an administrator's reset keeping the old password back; recovery refusing an earlier password without
  spending the code; session hours, idle minutes and no-idle; remember-me only while offered; the stored policy
  starting at configuration's; every out-of-range knob refused; a change stored, seen by another replica and audited
  with before and after; history forgotten when turned off; an auditor reading and only an administrator changing
  it over HTTP), `IntegrationClientLimitsTests` (10: tokens only from inside an allowlist, an IPv4-mapped address
  being the same address, an unknown address in no network; the allowlist told only to whoever knew the secret;
  anywhere without one; a token outside its list resolving as not allowed and refused on a real call, audited;
  a change keeping or clearing the list; a year's secret, refused once expired, renewed by a new one; the notice
  before expiry; the token endpoint's reasons and their audit; administrators' addresses normalised and nonsense
  refused), `MetricsTests` (the secret expiry samples, and the alert rule naming them); in the frontend, the policy
  card (4), the API clients page (2 more), the sign-in page hiding remember-me when it is off.
- **Faults put back, each caught:** the lockout, idle sign-out, remember-me, expiry on the session and on the user
  page, and the password length each ignoring the policy; a person's change skipping history; an administrator's
  reset keeping none; the current password not counted; history looking one too far back; history never pruned;
  recovery skipping history; history kept when turned off; a longest lock shorter than the first; any account
  changing the policy; the allowlist letting everyone in; an expired secret still working; the allowlist told to a
  guesser; a new secret keeping the old expiry; a change without a list clearing it; a token outside its list let
  through; the refusal hiding its reason; a network with bits past its prefix accepted; no notice before expiry;
  no expiry in the metrics; in the frontend, remember-me shown when off, networks not sent, no expiry warning,
  an out-of-range knob accepted.
