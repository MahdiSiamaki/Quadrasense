# ADR-032: SMS through MCI's Bulk Sender

- **Status:** Accepted
- **Date:** 2026-11-29
- **Decided by:** the product owner, who has applied to MCI for a short code and an SMS sender number for PI,
  handed over MCI's four Bulk Sender documents on 2026-11-29 and asked for whatever changes they make necessary.
  The choices below were left to this work and are the owner's to overturn.
- **Extends:** ADR-022 Decision 8, which sends SMS over SMPP or through a configured HTTP request. Both stay.
- **The documents:** summarised in `docs/integration/MCI-BULK-SENDER.md`, cited here by number and section.

## Context

ADR-022 built SMS for recovery codes, contact proofs and notices on the owner's word of 2026-11-09 that MCI's
gateway speaks SMPP. The short code MCI is issuing for PI comes through another door: MCI's Bulk Sender, an HTTP
API behind an OAuth2 sign-in (documents API-001 and API-011). Two of its properties rule out the configurable HTTP
sender PI already has:

- **Its token expires.** The password grant returns a bearer token for 3,600 seconds (§1). The configurable sender
  sends fixed headers, and a token pasted into one stops working within the hour.
- **A refused message is answered 200.** The answer is a list of ids, one per message, and an id that is a number
  from 1 to 255 is an error code: that message was not sent (§2, the response's parameters). The configurable
  sender can only look for a fixed string in the answer, and an id and a code have none in common. It would have
  recorded a recovery code refused for an invalid number as sent.

## Decision 1: a sender of its own, used first

`BulkSenderSmsSender`, behind the same `IContactDelivery` seam, configured by six values:
`Auth:Delivery:BulkSender:TokenUrl`, `:SendUrl`, `:ClientId`, `:Username`, `:Password` and `:Source` (the short
code). With all six set it is used before SMPP and before the HTTP gateway, because it is the door MCI is opening
for PI. With only some set, SMS stays off and the log names the empty ones, never a value: a half-typed `.env` is a
mistake to point at, not a reason to stop the system, and ADR-022 already makes "no SMS" a supported state. An
address that is not absolute HTTP or HTTPS stops the start, as an SMTP security setting that means nothing does.

None of the six has a default. They are MCI's - two internal addresses, the OAuth2 client its documents name for
every account, the account, its password and the short code - and this repository is public. The owner keeps them
with the documents, outside it.

## Decision 2: one sign-in, shared, renewed a minute early

The token is held until a minute before it expires and shared by every message. Messages sent at the same moment
wait for one sign-in rather than each making its own. A 401 from the API - a token revoked, a server restarted -
drops it, and the message is tried once more under a new one, once.

The refresh token is not used. The documents' sample gives it 1,800 seconds against the access token's 3,600 (§1),
so it has expired by the time the access token needs replacing: a refresh grant would fail first every time and
fall back to the password grant. The password grant alone is the same traffic with one path fewer.

## Decision 3: the Peer2Peer API, one message a call

The two send APIs share the sign-in, the answer and the error codes. Send Bulk (API-011 §2) sends one text to up to
100 numbers. Peer2Peer (API-001 §2) sends up to 100 messages, each with its own number and text. Every message PI
sends is one person's - their code, their notice - which is what Peer2Peer describes, and it would let the security
notices go out in one call if their volume ever asked for it. Today it carries one message a call, as SMPP does.

Each message is `smsClass` NORMAL: plain text, which the Bulk Sender encodes. BINARY, with its `dcs`, `hasUdh` and
`protocolId`, is for content PI never sends. The number is the stored `+989123456789` without its plus, one of the
forms the documents accept: Url-001 §4 lists five, and API-001's sample uses three.

## Decision 4: the answer is read, and a code says what it means

An id is a message accepted. A code becomes a failure that says what MCI's table says (§3) - "the short code may
not send at this hour (social hours) (code 98)" - in the log and as the audit trail's `delivery_failed`, never to
the person. The HTTP statuses the documents list (§4) are named the same way: 403, an account without access to the
API; 404, a wrong address; 429, more than the account's messages a second. A failure never carries the text, which
holds the code, the password, or an address.

What happens next is what already happens to any failed send. A recovery code is not sent, and the person asks
again. A security notice waits in its table and is tried again every minute (ADR-029), which is the right answer
to a full queue (22), to the account's TPS (9, 429) and to social hours (98).

## Not built: delivery reports and incoming messages

Two of the documents, Url-001 and Url-002, describe the other direction: the Bulk Sender calls a URL the customer
gives it, with batches of up to 200 delivery reports, or of messages people sent to the short code. Neither is
built.

- **Nothing in PI reads an incoming message.** A "reply 1 if this was not you" would be a feature of its own, with
  a threat model of its own.
- **A delivery report would say whether a code or a notice reached the phone**, which the SMPP sender does not ask
  for either. It is worth having for the security notices. But it is an endpoint another system calls, with no
  authentication the documents define, that must answer within 300 ms at up to 30 calls at once, and it means
  nothing without the message ids stored. Whether PI takes inbound calls from the Bulk Sender is the owner's
  decision, and each such connection is requested (red lines §1-4 row 5). `docs/backlog.md` has the cost.
  **The owner's answer, 2026-11-29:** once the first real code has arrived through the Bulk Sender, not before.

If MCI's form for the short code asks for these URLs, the answer today is none.

## Rejected

| Option | Why not |
|---|---|
| The configurable HTTP sender | Fixed headers cannot carry an hourly token, and a fixed string cannot tell an id from a code: a refused message would count as sent |
| The refresh grant | Its token expires before the access token does (1,800 s against 3,600 s) |
| A sign-in for every message | Twice the requests, and a new session on MCI's identity server for every code |
| Send Bulk | One text to many numbers; each of PI's messages is one person's |
| Refusing to start on a plain-HTTP address | MCI's documents give HTTP addresses: refusing would leave PI without SMS until MCI offers HTTPS. The log says it at every start instead, and the question goes to MCI |
| Stopping the API when the settings are half set | SMS off is a supported state (ADR-022); the log names what is missing |

## Consequences

- Six variables in `.env`, `SQM_BULK_SENDER_*`, empty by default: a deployment that sets none behaves as before.
- The VM needs a route to the Bulk Sender's two hosts, and OpenShift an egress IP (red lines §1-4 row 4).
- **The documented addresses are plain HTTP.** Over them the account's password and every code cross the network in
  clear, short of red line §2-1 row 8 ("HTTPS for every application"). The API says so in its log; ask MCI for
  HTTPS.
- What to settle with MCI as the short code is issued - social hours, a short code that is not promotional, a TPS,
  credit - is listed in `docs/integration/MCI-BULK-SENDER.md` §5.
- `SecurityNoticeService` cuts a long brief with "..." instead of "…". One character outside the SMS default
  alphabet turns all 160 into UCS-2, three paid parts, and the SMPP sender showed it as "?". The test that said
  "fits one part" counted only characters.

## How it was proved

`backend/tests/Sqm.Integration.Tests/BulkSenderTests.cs` plays both endpoints with the answers the documents list:
42 cases, no database and no network, so they run in the department pipeline too. Each fault below was put back on
purpose, the project rebuilt, and the tests beside it failed; with every file restored, all 89 delivery tests pass.

| Put back on purpose | Tests that failed |
|---|---|
| A code read as an id | `A_code_where_the_id_should_be_is_a_refusal_that_says_what_it_means`, 7 of 7 |
| A token never renewed | `One_sign_in_serves_every_message_until_a_minute_before_its_token_expires` |
| A token never kept | The same, and `Messages_sent_at_the_same_moment_wait_for_one_sign_in` |
| No new token after a 401 | `A_token_the_api_no_longer_takes_is_replaced_and_the_message_tried_once_more`, `A_new_token_refused_too_is_a_failure_and_not_a_loop` |
| No lock around the sign-in | `Messages_sent_at_the_same_moment_wait_for_one_sign_in` |
| SMPP chosen before the Bulk Sender | `The_Bulk_Sender_is_used_before_SMPP_and_an_HTTP_gateway` |
| A half-set channel not reported | `A_Bulk_Sender_with_a_setting_left_empty_is_off_and_the_log_says_which` |
| Plain HTTP not reported | `Plain_http_is_said_in_the_log_at_the_start`, both HTTP cases |
| The brief cut with "…" | `A_text_message_fits_one_part` (`OperationsTests`) |

**Not proved: MCI's real Bulk Sender.** There is no account yet. The first message through the real service is the
test that remains, and `docs/integration/MCI-BULK-SENDER.md` §6 says how to make it.
