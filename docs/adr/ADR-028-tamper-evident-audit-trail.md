# ADR-028: The audit trail, sealed into a chain, on stdout and in the SIEM

**Status:** Accepted, 2026-11-27.
**Decided by:** MCI's red line FR-NSM-204/00 §2-4 row 1 (the audit trail in the SOC's SIEM), and the owner's
request of 2026-11-26 for every security mechanism of Ganjineh, the red lines first. Phase 2 of that work.

## Context

The audit trail was already append-only by grant: the application's database role may add audit rows and
never change or delete them (`db/operational/grants`), and that is proved by a test that tries. What a
grant cannot cover is anyone holding stronger credentials - the database owner, a superuser, whoever
restores a copy - and nothing left the database: the red line's SIEM copy did not exist.

Ganjineh chains every entry with an HMAC-SHA256 under a key kept outside the database, writes every entry to
stdout and to syslog, verifies the chain on a schedule and on demand, and alerts when it breaks or when syslog
is down.

## Decision 1: every entry sealed into a chain

`audit.seal` holds one row per entry of either audit table - the identity events (`audit.event`) and the
import platform's (`imports.import_audit`), because the Audit Log page shows both as one trail.

```
mac(n) = HMAC-SHA256(key, "quadrasense-audit-v1" ‖ n ‖ mac(n-1) ‖ entry as stored)
```

- **The entry as stored**: every column, in a fixed order, as a JSON array; times in whole microseconds as
  PostgreSQL keeps them, the JSON detail as PostgreSQL's own normalised text of the `jsonb`. Only stored
  columns: what the page derives for display - an import entry's single "target" - cannot mask a change to
  the job, file and TAC version columns it is derived from.
- **What it shows:** a changed entry no longer matches its seal; a removed entry leaves a seal with nothing
  to match; a removed seal leaves a gap in the numbers; a changed seal fails itself and the next; a new seal
  needs the key. The check reports the first place the chain fails and what was found there.
- **What it cannot show alone:** that the newest entries were removed together with their seals - the end of
  a chain looks like any other end. So every seal also leaves the database as it is made (Decisions 3 and 4),
  and each API process remembers the highest seal it has seen: a chain shorter than that is reported broken.
- **What it does not claim:** an entry inserted by someone who can write the table is sealed like any other.
  The grant still keeps the application from doing that; the chain is about change and removal.
- **A separate table, not a column**: the application may not UPDATE an audit row, and a column would have
  to be written after the row exists. The application may add seals and checks and never change them
  (`db/operational/grants/029_audit_chain.sql`).

## Decision 2: the key, from the authenticator key

HKDF-SHA256 of `Auth:TwoStep:SecretKey`, with its own label. One secret on the server serves both, kept apart
from the database and its backups; neither use can stand in for the other. `key_id` (a hash of the derived
key) records which key made each seal, so a server with another key reports how many it cannot check instead
of calling them broken. The cost: the two keys change together - and losing the authenticator key is already
the day every authenticator is set up again. Without a key (Development), nothing is sealed and the page says
so; outside Development the API does not start without one (ADR-027).

## Decision 3: sealed by the API, every few seconds

A background service in the API seals what has no seal yet every 5 seconds (`Audit:SealInterval`), one
replica at a time by an advisory lock; the worker writes import entries and seals none, so the key lives in
one kind of process.

- **"No seal yet", never "above the last id":** rows become visible in the order their transactions commit,
  not the order of their ids. Each round looks at the last day; the whole trail is looked through on start
  and hourly, so an entry carrying an old timestamp from a long transaction is sealed too.
- **The window:** an entry is unsealed for at most a round. Seconds, not the minutes a batch job would leave.
- **The first start seals everything already there,** in time order. It cannot prove what happened to those
  entries before; from then on they are covered.
- **Checked hourly** (`Audit:VerifyInterval`) and on demand (the Audit Log page's "Check now", any holder of
  `audit.view`); every check is recorded in `audit.chain_check`, and a broken chain is logged as critical.

## Decision 4: every sealed entry on stdout, as a JSON line

As each entry is sealed, the API writes it - seal, sequence number and key id included - as a log line of
its own category, `Sqm.Audit` (event 4900), through the JSON console logger. Whatever collects the
containers' output (OpenShift's log forwarding, `docker logs` on the VM) holds a copy outside the database.

## Decision 5: the SIEM, over TLS, with a cursor

`Audit:Syslog:*` names the collector; empty is off.

- **TLS by default** (RFC 5425, TLS 1.2 or 1.3, port 6514), plain TCP or UDP for a collector that speaks
  nothing else. The collector's certificate must chain to the system's trust or to `TrustedCaPath` (an
  internal CA, trusted for this connection only) and name the host; a client certificate when asked.
- **RFC 5424 or JSON.** RFC 5424's header carries the chain's number as `meta sequenceId` (IANA-registered, so
  a collector can see a gap) and the product as `origin`; the entry itself, seal included, is the message as
  JSON - every SIEM parses that, and no private enterprise number is needed. Octet counting (RFC 6587) or a
  newline between messages on a stream.
- **A cursor so nothing is lost** (`audit.export_cursor`): read past the cursor, send, and only then move it,
  in one transaction under an advisory lock (one sender across replicas). A failed send rolls back and is
  sent again: at least once, never skipped; a collector drops a repeat by its sequence number.
- **What TCP cannot tell:** a collector gone without closing the connection accepts writes into the
  operating system's buffer for a while, and those are lost while the cursor moves on. Hence a connection
  idle five minutes is replaced (the handshake finds a dead collector), the sequence number on every message,
  and **resend from any entry** (`POST audit/export/resend`, `system.admin`, audited).
- **Down:** `failing_since` records when sending began to fail; past `Audit:Syslog:AlertAfter` (15 minutes)
  the administrators are told (ADR-029). Entries wait in the database meanwhile.

## Rejected

- **Hash chain without a key** (SHA-256 of the previous entry): anyone able to change an entry recomputes
  every hash after it. The key is what they lack.
- **Chaining inside the insert, under a lock:** every writer of either table - the API, the worker, the
  migrator, future code - would have to take part, and every audit write would serialise behind one lock.
  The sealer reads both tables and needs nobody's cooperation, at the cost of a seconds-long window.
- **A database trigger:** it would need the key in the database, or passed in every session.
- **A logging library's syslog sink:** none says whether a message was written, and the cursor must move
  only after it was.

## How it was proved

- **Tests:** `AuditChainTests` (38, no database: the key's derivation; every column of either kind of entry
  breaks its seal; the place in the chain and the seal before it; an entry moved to the other table; the
  JSON line; RFC 5424 header, priority by outcome, octet counting in bytes, line feeds, UDP; header fields
  sanitised), `AuditChainStoreTests` (14: sealed in order without gaps, import entries too, an old entry
  sealed by the sweep and not the routine round, one sealer at a time; a changed entry, a changed detail, a
  removed entry, a removed seal, a forged seal and a shortened chain each found, another key reported as
  unverifiable and not broken; the application refused UPDATE and DELETE on seals; the cursor moving only
  after a delivery; resending audited), `SyslogClientTests` (6, real sockets: TLS with an internal CA, a
  certificate for another name refused, an untrusted CA refused, nobody listening, line feeds over TCP, UDP),
  `AuditChainServiceTests` (2: a new entry sealed within seconds by the running API and its JSON line on
  stdout with its seal; an auditor checks the chain, only an administrator resends); in the frontend,
  `AuditIntegrityBanner.spec` (4).
- **Tampering is proved without tampering:** each change is made as the owner inside a transaction, the chain
  walked inside it, and the transaction rolled back - the shared development database's trail is never left
  broken. The whole laptop trail (18,638 entries) was sealed and checked intact.
- **Faults put back, each caught:** an event column or an import column left out of the seal, the seal
  ignoring the one before it, a failure sent as a notice, octets counted as characters, a gap passing, a
  sealed entry allowed to vanish, a shortened chain unnoticed, old entries never swept, the cursor moved
  before delivery, the failing state not cleared, resend off by one or unaudited, TLS accepting another
  name, sealed entries not written to stdout, resend open to every auditor.
