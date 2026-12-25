// Oversight: who looked at what (NF-25), the access review (NF-26), and what each system asked for (IM-23).
import type { AccessReviews, ReviewRow } from '@/api/accessReview'
import type { ClientUse } from '@/api/integration'
import type { Reader, ReadingFinding, WhoLooked } from '@/api/reading'
import { AUDIT, CLIENTS, holds, PEOPLE, permissions, roles, type Person } from './admin'
import { ago, around, chance, median } from './days'
import { ME, on, Refusal, REZA, wrote } from './server'

const DAY = 60 * 24
const dayOf = (back: number) => ago(back * DAY).slice(0, 10)
const one = (id: number) => ({ id, name: PEOPLE[id - 1]!.name })
const refs = (codes: string[]) => codes.map((code) => roles.find((r) => r.code === code)!).map((r) => ({ id: r.id, code: r.code, displayName: r.displayName }))

// --- who looked at what --------------------------------------------------------------------------------------------------

const KEPT = 24
const lookupsOn = (id: number, back: number) => back < KEPT
  ? AUDIT.filter((e) => e.actorUserId === id && e.action.startsWith('lookup.') && e.occurredAt.slice(0, 10) === dayOf(back)).length
  : Math.round(({ 1: 2, 2: 1, 3: 16, 7: 8 }[id] ?? 0) * (0.5 + chance(`look ${id} ${back}`)))
const findings: (ReadingFinding & { back: number })[] = [
  { id: 41, signal: 'many', back: 3, people: [one(3)], lookups: lookupsOn(3, 3), usual: 17, kind: null, explained: null },
  { id: 40, signal: 'oddHours', back: 6, people: [one(7)], lookups: 11, usual: null, kind: null, explained: null },
  { id: 38, signal: 'same', back: 9, people: [one(1), one(2), one(3), one(7)], lookups: 9, usual: null, kind: 'msisdn', explained: null },
  {
    id: 35, signal: 'colleague', back: 13, people: [one(7)], lookups: 1, usual: null, kind: 'msisdn',
    explained: { text: wrote('Asked Kian: the colleague had called the desk about their own line.', 'از کیان پرسیدم: همکار دربارهٔ خط خود با پشتیبانی تماس گرفته بود.'), by: REZA, at: ago(12 * DAY) },
  },
  {
    id: 31, signal: 'own', back: 20, people: [one(3)], lookups: 2, usual: null, kind: 'msisdn',
    explained: { text: wrote('Tried a look-up with their own number. Asked to use the training numbers.', 'جست‌وجو را با شمارهٔ خود آزمایش کرده بود. خواستم از شماره‌های آموزشی استفاده کند.'), by: PEOPLE[4]!.name, at: ago(19 * DAY) },
  },
].map((f) => ({ ...f, day: dayOf(f.back) }) as ReadingFinding & { back: number })
const SINCE = dayOf(52)

on('GET /audit/reading', ({ query, empty }) => {
  const days = Number(query.get('days') ?? 30)
  const reader = (p: Person): Reader => {
    const trend = Array.from({ length: Math.min(days, 90) }, (_, i) => lookupsOn(p.id, days - 1 - i))
    const busy = trend.filter((n) => n > 0)
    return {
      person: one(p.id), roles: refs(p.roles), lookups: trend.reduce((a, b) => a + b, 0), days: busy.length, most: Math.max(0, ...trend), usual: Math.round(median(busy.length ? busy : [0])),
      oddHours: { 3: 1, 7: 6 }[p.id] ?? 0, files: { 1: 1, 3: 2 }[p.id] ?? 0, trend,
    }
  }
  return {
    from: dayOf(days - 1), to: dayOf(0), since: SINCE, findings: empty ? [] : findings.filter((f) => f.back < days),
    readers: empty ? [] : PEOPLE.map(reader).filter((r) => r.lookups > 0).sort((a, b) => b.lookups - a.lookups),
  }
})
on('POST /audit/reading/findings/:id/explain', ({ at, body }) => {
  const found = findings.find((f) => f.id === Number(at[0]))
  if (!found) return new Refusal(404, 'No such finding.')
  found.explained = { text: body.text, by: ME, at: ago(0) }
})
/** One number is the one the finding speaks of; any other gets a few look-ups, or none. */
on('POST /audit/reading/who', ({ body }): WhoLooked => {
  const known = body.value === '9121234003'
  const n = known ? 9 : Math.floor(chance(`who ${body.value}`) * 5)
  const who = known ? [3, 3, 7, 1, 3, 2, 7, 3, 3] : [3, 7, 1, 3, 2]
  const action = { msisdn: 'lookup.subscriber', imsi: 'lookup.imsi', imei: 'lookup.imei' }[body.kind as 'msisdn']
  return {
    since: SINCE, total: n,
    entries: Array.from({ length: n }, (_, i) => ({
      at: ago((known ? 9 : 14) * DAY + i * 670 + Math.round(chance(`${body.value} ${i}`) * 240)), person: one(who[i]!), action, sourceIp: PEOPLE[who[i]! - 1]!.ip,
    })),
  }
})

// --- the access review ---------------------------------------------------------------------------------------------------

/** Permissions whose use leaves an entry. The others only open a page. */
const RECORDED = new Set(permissions.map((p) => p.code).filter((code) => !code.endsWith('.view')))
const used = (p: Person, code: string) => AUDIT.some((e) => e.actorUserId === p.id && e.action === code)
const sensitive = new Set(permissions.filter((p) => p.isDangerous).map((p) => p.code))
const decided: Record<number, ReviewRow['decision']> = {
  1: { kind: 'kept', by: REZA, at: ago(5 * DAY), before: null },
  4: { kind: 'kept', by: REZA, at: ago(5 * DAY), before: null },
  5: { kind: 'kept', by: REZA, at: ago(4 * DAY), before: null },
  6: { kind: 'changed', by: ME, at: ago(2 * DAY), before: refs(['analyst']) },
}
const row = (p: Person): ReviewRow => {
  const held = [...holds(p)]
  return {
    id: p.id, name: p.name, jobTitle: p.job, roles: refs(p.roles), lastLoginAt: p.lastSeen === null ? null : ago(p.lastSeen), held: held.length,
    unused: held.filter((code) => RECORDED.has(code) && !used(p, code) && (p.lastSeen === null || chance(`used ${p.username} ${code}`) > (p.roles.includes('administrator') ? 0.86 : 0.7))),
    sensitive: held.filter((code) => sensitive.has(code)), unrecorded: held.filter((code) => !RECORDED.has(code)).length,
    exceptions: [...(p.grants ?? []).map(([code, reason]) => ({ code, effect: 'grant' as const, reason })), ...(p.denies ?? []).map(([code, reason]) => ({ code, effect: 'deny' as const, reason }))],
    decision: decided[p.id] ?? null,
  }
}
let open = true
const past: AccessReviews['past'] = [{ id: 1, opened: '2026-06-01', closed: '2026-06-29', by: [REZA, ME], people: 8, kept: 6, changed: 1, deactivated: 1 }]
on('GET /access-review', ({ empty }): AccessReviews => ({
  current: open && !empty ? { id: 2, opened: '2026-12-01', due: '2026-12-31', since: '2026-06-29', rows: PEOPLE.filter((p) => !p.off).map(row) } : null,
  next: '2027-06-01', past,
}))
on('POST /access-review/keep', ({ body }) => { decided[body.user] = { kind: 'kept', by: ME, at: ago(0), before: null } })
on('POST /access-review/undo', ({ body }) => { delete decided[body.user] })
on('POST /access-review/:id/close', () => {
  open = false
  const kinds = Object.values(decided).map((d) => d!.kind)
  const count = (kind: string) => kinds.filter((k) => k === kind).length
  past.unshift({ id: 2, opened: '2026-12-01', closed: ago(0).slice(0, 10), by: [ME, REZA], people: kinds.length, kept: count('kept'), changed: count('changed'), deactivated: count('deactivated') })
})

// --- what each system asked for ------------------------------------------------------------------------------------------

const trend = (name: string, usual: number) => Array.from({ length: 30 }, (_, i) => Math.round(around(`${name} ${i}`, usual, 0.3)))
const USE: Omit<ClientUse, 'id'>[] = [
  {
    calls: 412_604, refused: 37, lastCallAt: ago(4), trend: trend('lodestone', 13_700),
    questions: [{ scope: 'inventory.read', calls: 398_160, refused: 31 }, { scope: 'changes.read', calls: 13_924, refused: 6 }, { scope: 'events.read', calls: 520, refused: 0 }],
    reasons: [{ reason: 'rate', count: 31 }, { reason: 'token', count: 6 }],
  },
  {
    calls: 9_842, refused: 1_126, lastCallAt: ago(52), trend: trend('tessera', 320),
    questions: [{ scope: 'inventory.read', calls: 8_722, refused: 6 }, { scope: 'changes.read', calls: 1_120, refused: 1_120 }],
    reasons: [{ reason: 'scope', count: 1_120 }, { reason: 'network', count: 6 }],
  },
  { calls: 0, refused: 0, lastCallAt: null, trend: [], questions: [], reasons: [] },
]
on('GET /integration/clients/use', (): ClientUse[] => CLIENTS.map((c, i) => ({ id: c.id, ...USE[i]! })))
