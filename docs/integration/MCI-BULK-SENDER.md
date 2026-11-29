# MCI's Bulk Sender

**Status:** 2026-11-29. MCI is issuing PI a short code and an SMS sender number, and the owner received four
documents with the application. PI sends through the Peer2Peer API (ADR-032). The two documents about calls in the
other direction are summarised here and not built. Nothing has been sent through the real service yet: there is no
account.

PI sends SMS for three things only: a code to reset a password, a code to prove a phone number, and notices to an
account's owner or to the administrators (ADR-022, ADR-029). Each message is one person's, in English, and fits one
part.

## About these documents

They are MCI's internal documents, two of them marked confidential, and **this repository is public**. So this page
says what they specify, in our own words, with section references, and leaves out every address, hostname, URL,
account name and contact - as `docs/operations/deployment/` does for MCI's DevOps guide and red lines. The documents
themselves and the values PI needs are kept on the owner's machine, in `.private/mci-bulk-sender/`.

| Document | Number | Version | What it specifies | In PI |
|---|---|---|---|---|
| Peer2Peer Bulk API | MCI-Bulk Sender-Tech-Ext-API-001 | 2.1, 2021-04-12 | Up to 100 messages in one call, each with its own number and text | **Used** (ADR-032) |
| Send Bulk API | MCI-Bulk Sender-Tech-Ext-API-011 | 2.1, 2021-04-12 | One text to up to 100 numbers | Not used: the same sign-in, answer and codes, for a message to many |
| Delivery Url | MCI-Bulk Sender-Tech-Ext-Url-001 | 1.1, 2021-01-19 | The Bulk Sender calls the customer's URL with delivery reports | Not built |
| MO Url | MCI-BulkSender-Tech-Ext-Url-002 | 1.0, 2020-06-28 | The Bulk Sender calls the customer's URL with messages people sent to the short code | Not built |

The two URL documents are dated in the Persian calendar; the dates above are converted.

## 1. Signing in (API-001 and API-011, §1)

OAuth2's password grant. A form-encoded `POST` to the token endpoint with `grant_type=password`, a `client_id` the
documents name (the same for every account), and the account's `username` and `password`. The answer carries a
bearer `access_token` with `expires_in` 3,600 seconds, and a `refresh_token` with `refresh_expires_in` 1,800. Every
request to the API carries `Authorization: Bearer` and the token.

**In PI:** one token, shared by every message and replaced a minute before it expires. After a 401, one new sign-in
and one more try. No refresh grant: its token expires before the access token does.

## 2. Sending (API-001 and API-011, §2)

Both are a JSON `POST` of at most 100 entries.

| | Peer2Peer (API-001) | Send Bulk (API-011) |
|---|---|---|
| Body | `smsMtDtoList`: a list of messages | one message, and `destinationList`: a list of `mobileNo` |
| Per message | `source`, `destination`, `smsClass`, `message` | `source`, `smsClass`, `message` |
| Optional, for BINARY | `dcs`, `hasUdh`, `protocolId` | the same |

- `source` is the short code; mandatory.
- `smsClass` is `NORMAL`, `BINARY`, `FLASH` or `SMART`; mandatory.
- `message` is the text. Binary content that the basic alphabet cannot carry goes as UTF-16BE, in Base64.
- The documents' samples write numbers as `9121234567`, `09121234567` and `989121234567`. An invalid one is refused
  item by item (code 11), not for the whole call.

**In PI:** Peer2Peer, one message a call: `source` the short code, `destination` the stored number without its plus
(`989121234567`), `smsClass` `NORMAL`, `message` the message's brief (160 characters at most, in the default
alphabet).

## 3. The answer (§2, §3 and §4)

`{"smsIdList": [...]}`: one entry per message, in the order sent. **An entry that is a number from 1 to 255 is an
error code, and that message was not sent.** Anything else is the message's id. So a refused message is answered
200.

| Code | Meaning | For PI |
|---|---|---|
| 9 | More messages a second than the account's TPS | Transient: a notice is tried again every minute; a person asks again |
| 10 | The short code is not valid | `Source` is wrong |
| 11 | The destination number is not valid | A number the Bulk Sender does not serve, such as one abroad: PI sends only proved numbers, in one form |
| 16 | The account is not active | MCI |
| 18 | The short code is not registered in Shahkar | MCI, at issue |
| 20 | The account has no TPS assigned | MCI, at issue |
| 22 | The queue is full; try again later | Transient, as 9 |
| 41 | The account has no credit | Credit for the account |
| 42 | An internal error updating the account's credit | MCI |
| 65 | The account may not use this short code | MCI, at issue |
| 67 | The account may not use this SMS class | MCI: PI uses `NORMAL` |
| 70 | The account may not use this data coding | PI sends none |
| 98 | The short code may not send at this hour ("social hours") | A code asked for then is refused; a notice waits. See §5 |
| 104 | A binary message that is not valid Base64 | PI sends no binary |

The statuses: 200; 401 unauthorised; 403 forbidden; 404 not found; 429 too many requests, more than the account's
TPS.

**In PI:** an id is success. A code or a refusing status is a failure that names it - "the short code may not send at
this hour (social hours) (code 98)" - in the API's log and as the audit trail's `delivery_failed`. Never to the
person, and never with the text, the password or an address.

## 4. Calls in the other direction (Url-001 and Url-002), not built

Both documents describe the same mechanism: the Bulk Sender `POST`s a JSON list to a URL the customer gives it.

- **Batches** of up to 200, of varying size: the documents warn not to assume a fixed number.
- **Time:** at most 300 ms to connect and 300 ms to answer; about 3 ms and 7 ms expected.
- **Load:** up to 30 calls at once. A URL that cannot be reached is called again later.
- **Numbers** may come in any of five forms: `9123456789`, `09123456789`, `989123456789`, `+989123456789`,
  `00989123456789`.
- **Authentication:** none is defined.

A delivery report (Url-001 §3) always carries `id` (the message's id, as the send answered), `src` (the subscriber's
number), `dst` (the short code) and `delivered`. It may also carry `finalStatus`, `submitDate`, `deliveredDate`, `err`
(an error's text), `partNumber`, `partCount`, and `type` (`SINGLE`: one report for the whole message; `PART`: one for
each part). `finalStatus` is one of:

| | |
|---|---|
| `DELIVRD` | Delivered |
| `EXPIRED` | Expired before delivery |
| `UNDELIV` | Not delivered |
| `UNKNOWN` | Not known |
| `DND` | The subscriber has turned promotional messages off |
| `SPAM` | The text holds forbidden words |
| `NOROUTE` | No route to the sending gateway |
| `REJECTD` | Not delivered, for any other reason |

An incoming message (Url-002 §3) carries `src` (the subscriber's number), `dst` (the short code), `msg` (the text) and
`createdAt`.

**In PI:** neither is built (ADR-032, `docs/backlog.md`). The delivery-report receiver comes once the first real code
has arrived through the Bulk Sender (the owner, 2026-11-29). If MCI's form for the short code asks for these URLs, the
answer today is none.

## 5. To settle with MCI as the short code is issued

| # | What | Why |
|---|---|---|
| 1 | The two addresses, the account and its password, the OAuth2 client, the short code | The six settings (§6) |
| 2 | **HTTPS** for both addresses | The documents give plain HTTP: the account's password and every code would cross the network in clear (red lines §2-1 row 8). The API says so in its log at every start |
| 3 | **No social hours** on PI's short code | Code 98: a recovery code asked for at night would be refused, and notices would wait for the morning |
| 4 | The short code registered as a **service, not a promotional** one | `DND` means "promotional messages turned off": a promotional short code would not reach a person who turned them off, and an administrator could miss a code or a security notice |
| 5 | A TPS assigned to the account, and credit | Codes 20 and 41. PI's volume is a few messages a day |
| 6 | The short code registered in Shahkar, and the account allowed the short code and the `NORMAL` class | Codes 18, 65 and 67 |
| 7 | Delivery report and incoming-message URLs: **none for now** | §4 |
| 8 | A route from the department VM to the two hosts, and their names resolved there; on OpenShift, an egress IP | The VM calls out to nothing today (red lines §1-4 row 4), and the documents' host names are MCI-internal |

## 6. Turning it on

On the server, in `.env`, never in the repository and never through a chat, as for the other secrets there
(`docs/operations/deployment/02-department-vm.md` §6):

```
SQM_BULK_SENDER_TOKEN_URL=
SQM_BULK_SENDER_SEND_URL=
SQM_BULK_SENDER_CLIENT_ID=
SQM_BULK_SENDER_USERNAME=
SQM_BULK_SENDER_PASSWORD=
SQM_BULK_SENDER_SOURCE=
```

`.private/mci-bulk-sender/README.md`, on the owner's machine, holds the values the documents give; the account, its
password and the short code come from MCI with the short code. The next deployment restarts the API with them. Then:

1. **The API's log at start.** No "partly set" line (event 4232). A "plain HTTP" line (4233) if the addresses are
   HTTP.
2. **`GET /api/v1/auth/options`** answers `recoverBySms: true`, and the sign-in page offers recovery by SMS.
3. **The first message through the real service:** an administrator proves their number from their profile. The
   code arrives, or the API's log says what MCI answered, by code and meaning.
4. **The Security page:** a notice that was waiting because no channel was configured goes out within a minute.
