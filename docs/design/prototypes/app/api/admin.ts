/** Accounts, roles, the audit log and the systems that call the API. Nobody in it exists, and no address in it is anyone's. */
import type { AuditRecord, UserDetail, UserSummary } from '@/api/admin'
import type { SessionInfo } from '@/api/auth'
import type { IntegrationClient } from '@/api/integration'
import access from './access.json'
import { ago, chance, today } from './days'
import { ME, NIMA, on, page, Refusal, REZA, wrote } from './server'

// --- permissions and roles ---------------------------------------------------------------------------------------------

/** Today's product does not have the new permissions. */
const old = (codes: string[]) => (today ? codes.filter((c) => !access.proposed.includes(c)) : codes)
export const permissions = access.permissions.filter((p) => old([p.code]).length)
on('GET /permissions', () => permissions)

export interface Role { id: number; code: string; displayName: string; description: string; isSystem: boolean; codes: string[]; createdBy: string | null; twoStep: boolean }
export const roles: Role[] = [
  ...access.roles.map((r, i) => ({ id: i + 1, code: r.code, displayName: r.displayName, description: r.description, isSystem: true, codes: old(r.codes), createdBy: null, twoStep: true })),
  {
    id: 6, code: 'care_desk', displayName: wrote('Care desk', 'میز پشتیبانی'), description: wrote('Looks up one number at a time, masked.', 'هر بار یک شماره را جست‌وجو می‌کند. شناسه‌ها پنهان‌اند.'),
    isSystem: false, codes: ['dashboard.view', 'device.view', 'lookup.subscriber'], createdBy: REZA, twoStep: false,
  },
]
const roleOf = (code: string) => roles.find((r) => r.code === code)!

// --- people --------------------------------------------------------------------------------------------------------------

export interface Person {
  id: number; username: string; name: string; job: string; roles: string[]; lastSeen: number | null; made: number
  /** Given or taken beside the roles. */
  grants?: [string, string][]; denies?: [string, string][]
  locked?: boolean; off?: string; ip: string
}
const DAY = 60 * 24
export const PEOPLE: Person[] = [
  { id: 1, username: 'sara', name: ME, job: wrote('Head of data', 'سرپرست داده'), roles: ['administrator'], lastSeen: 35, made: 320 * DAY, ip: '192.0.2.14' },
  { id: 2, username: 'reza', name: REZA, job: wrote('System administrator', 'مدیر سامانه'), roles: ['administrator'], lastSeen: 190, made: 340 * DAY, ip: '192.0.2.9' },
  { id: 3, username: 'nima', name: NIMA, job: wrote('Fraud analyst', 'تحلیلگر تقلب'), roles: ['analyst'], lastSeen: 12, made: 210 * DAY, ip: '192.0.2.31', grants: [['campaign.approve', wrote('Second person for campaign lists', 'نفر دوم فهرست‌های کمپین')]] },
  { id: 4, username: 'leila', name: wrote('Leila Hosseini', 'لیلا حسینی'), job: wrote('Data operations', 'عملیات داده'), roles: ['data_operator'], lastSeen: 260, made: 300 * DAY, ip: '192.0.2.40' },
  { id: 5, username: 'omid', name: wrote('Omid Rahimi', 'امید رحیمی'), job: wrote('Internal audit', 'حسابرسی داخلی'), roles: ['auditor'], lastSeen: 9 * DAY, made: 180 * DAY, ip: '192.0.2.77' },
  { id: 6, username: 'maryam', name: wrote('Maryam Sadeghi', 'مریم صادقی'), job: wrote('Marketing manager', 'مدیر بازاریابی'), roles: ['viewer'], lastSeen: 3 * DAY, made: 160 * DAY, ip: '192.0.2.52', grants: [['campaign.export', wrote('Runs the trade-in campaign', 'مسئول کمپین تعویض گوشی')]] },
  { id: 7, username: 'kian', name: wrote('Kian Norouzi', 'کیان نوروزی'), job: wrote('Customer care', 'پشتیبانی مشتریان'), roles: ['care_desk'], lastSeen: 95, made: 90 * DAY, ip: '192.0.2.61', locked: true },
  { id: 8, username: 'parisa', name: wrote('Parisa Ebrahimi', 'پریسا ابراهیمی'), job: wrote('Network planning', 'برنامه‌ریزی شبکه'), roles: ['analyst'], lastSeen: 1 * DAY, made: 240 * DAY, ip: '192.0.2.45', denies: [['lookup.subscriber', wrote('Plans the network, needs no names', 'کار برنامه‌ریزی شبکه به شماره‌ها نیاز ندارد')]] },
  { id: 9, username: 'hamid', name: wrote('Hamid Kazemi', 'حمید کاظمی'), job: wrote('Product manager', 'مدیر محصول'), roles: ['viewer'], lastSeen: null, made: 41 * DAY, ip: '192.0.2.70' },
  { id: 10, username: 'shirin', name: wrote('Shirin Azadi', 'شیرین آزادی'), job: wrote('Analyst', 'تحلیلگر'), roles: ['analyst'], lastSeen: 118 * DAY, made: 290 * DAY, ip: '192.0.2.23', off: wrote('Moved to another department', 'انتقال به واحد دیگر') },
]
const person = (id: string | undefined) => PEOPLE.find((p) => p.id === Number(id))
export const holds = (p: Person) => {
  const fromRoles = new Set(p.roles.flatMap((code) => roleOf(code).codes))
  for (const [code] of p.grants ?? []) fromRoles.add(code)
  for (const [code] of p.denies ?? []) fromRoles.delete(code)
  return fromRoles
}
const refs = (p: Person) => p.roles.map(roleOf).map((r) => ({ id: r.id, code: r.code, displayName: r.displayName }))
const summary = (p: Person): UserSummary => ({
  id: p.id, username: p.username, displayName: p.name, email: `${p.username}@example.com`, jobTitle: p.job, provider: 'local', isActive: !p.off,
  isLocked: !!p.locked, lastLoginAt: p.lastSeen === null ? null : ago(p.lastSeen), createdAt: ago(p.made), roles: refs(p),
})
const detail = (p: Person): UserDetail => ({
  ...summary(p), phone: null, mustChangePassword: p.lastSeen === null, previousLoginAt: p.lastSeen === null ? null : ago(p.lastSeen + 1400), lastLoginIp: p.lastSeen === null ? null : p.ip,
  failedLoginCount: p.locked ? 5 : 0, lockedUntil: p.locked ? ago(-12) : null, passwordUpdatedAt: ago(Math.min(p.made, 74 * DAY)),
  deactivatedAt: p.off ? ago(110 * DAY) : null, deactivatedBy: p.off ? REZA : null, deactivationReason: p.off ?? null, createdBy: p.id === 2 ? null : REZA,
  updatedAt: ago(Math.min(p.made, 30 * DAY)), updatedBy: REZA, activeSessions: p.off || p.lastSeen === null ? 0 : p.id === 3 ? 2 : 1,
  emailVerifiedAt: p.lastSeen === null ? null : ago(p.made - DAY), phoneVerifiedAt: null, twoStepEnabledAt: p.lastSeen === null ? null : ago(p.made - DAY),
  permissions: permissions.map((q) => {
    const granted = p.grants?.find(([code]) => code === q.code)
    const denied = p.denies?.find(([code]) => code === q.code)
    return {
      ...q, isGranted: holds(p).has(q.code), grantedByRoles: refs(p).filter((r) => roleOf(r.code).codes.includes(q.code)).map((r) => r.displayName),
      grantedDirectly: !!granted, deniedDirectly: !!denied, overrideReason: (granted ?? denied)?.[1] ?? null,
    }
  }),
})
on('GET /users/administrators', () => ({ count: PEOPLE.filter((p) => p.roles.includes('administrator') && !p.off).length }))
on('GET /users', ({ query }) => {
  const words = (query.get('search') ?? '').toLowerCase()
  const rows = PEOPLE.map(summary).filter((u) => (!words || `${u.displayName} ${u.username} ${u.email}`.toLowerCase().includes(words)) &&
    (!query.get('role') || u.roles.some((r) => r.code === query.get('role'))) && (query.get('active') === null || String(u.isActive) === query.get('active')))
  const { rows: items, ...rest } = page(rows, { page: query.get('page'), pageSize: query.get('pageSize') })
  return { items, ...rest }
})
on('GET /users/:id', ({ at }) => { const p = person(at[0]); return p ? detail(p) : new Refusal(404, 'No such user.') })
on('GET /users/:id/sessions', ({ at }) => {
  const p = person(at[0])
  if (!p || p.off || p.lastSeen === null) return []
  const one = (n: number, agent: string, seen: number): SessionInfo => ({
    id: `s${p.id}${n}`, ip: p.ip, userAgent: agent, createdAt: ago(seen + 300), lastSeenAt: ago(seen), idleExpiresAt: ago(seen - 480), absoluteExpiresAt: ago(seen - 720),
    revokedAt: null, revokedReason: null, isCurrent: p.id === 1 && n === 1, remembered: n === 2,
  })
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36'
  return [one(1, chrome, Math.min(p.lastSeen, 35)), ...(p.id === 3 ? [one(2, chrome.replace('Windows NT 10.0; Win64; x64', 'X11; Linux x86_64'), 900)] : [])]
})

const role = (r: Role) => ({
  id: r.id, code: r.code, displayName: r.displayName, description: r.description, isSystem: r.isSystem, memberCount: PEOPLE.filter((p) => p.roles.includes(r.code)).length,
  permissionCodes: r.codes, createdAt: ago(340 * DAY), createdBy: r.createdBy, updatedAt: ago(20 * DAY), updatedBy: r.createdBy, twoStepRequired: r.twoStep,
})
on('GET /roles', () => roles.map(role))
on('GET /roles/:id', ({ at }) => { const r = roles.find((x) => x.id === Number(at[0])); return r ? role(r) : new Refusal(404, 'No such role.') })
on('GET /roles/:id/members', ({ at }) => { const r = roles.find((x) => x.id === Number(at[0])); return r ? PEOPLE.filter((p) => p.roles.includes(r.code)).map(summary) : [] })
on('POST /roles', ({ body }) => {
  if (roles.some((r) => r.code === body.code)) return new Refusal(409, 'A role with this code exists.')
  const made: Role = { id: Math.max(...roles.map((r) => r.id)) + 1, code: body.code, displayName: body.displayName, description: body.description, isSystem: false, codes: body.permissionCodes, createdBy: ME, twoStep: false }
  roles.push(made)
  return role(made)
})
on('PUT /roles/:id/permissions', ({ at, body }) => { roles.find((x) => x.id === Number(at[0]))!.codes = body.permissionCodes })

// --- the audit log -------------------------------------------------------------------------------------------------------

/** What each of them does in a working day, and how often. */
const HABITS: [who: number, action: string, category: AuditRecord['category'], times: number, target?: string][] = [
  [1, 'auth.login', 'authentication', 1], [2, 'auth.login', 'authentication', 1], [3, 'auth.login', 'authentication', 1], [4, 'auth.login', 'authentication', 1], [7, 'auth.login', 'authentication', 1], [8, 'auth.login', 'authentication', 1],
  [1, 'lookup.subscriber', 'data', 2, 'msisdn'], [2, 'lookup.imsi', 'data', 1, 'timeline'],
  [3, 'lookup.subscriber', 'data', 14, 'timeline'], [3, 'lookup.imei', 'data', 6, 'timeline'], [3, 'risk.list', 'data', 5, 'risk'], [7, 'lookup.subscriber', 'data', 9, 'msisdn'],
  [1, 'explorer.query', 'data', 3, 'explorer'], [8, 'planning.numbers', 'data', 2, 'planning'], [1, 'data.export', 'data', 1, 'risk'], [4, 'import.upload.sqm', 'import', 1, 'import'], [2, 'user.update', 'user', 1, 'user'],
]
const log: AuditRecord[] = []
for (let back = 0; back < 24; back++) {
  for (const [who, action, category, times, target] of HABITS) {
    // One day with far more look-ups than usual, for the page that shows who looked at what.
    const more = !today && back === 3 && who === 3 && action === 'lookup.subscriber' ? 82 : 0
    for (let n = 0; n < times + more; n++) {
      const roll = chance(`audit ${back} ${who} ${action} ${n}`)
      if (roll > 0.82) continue
      const p = PEOPLE[who - 1]!
      const refused = action === 'auth.login' && roll > 0.74
      log.push({
        entryId: '', occurredAt: ago(back * DAY + 20 + Math.round(roll * 640) + n * 3), actorUserId: refused ? null : who, actorName: refused ? p.username : p.name, action, category,
        outcome: refused ? 'failure' : action === 'lookup.subscriber' && roll < 0.012 ? 'denied' : 'success', targetType: target ?? null,
        targetId: target === 'import' ? String(297 - back) : target === 'user' ? '6' : null, targetName: target === 'user' ? PEOPLE[5]!.name : null, sourceIp: p.ip,
        correlationId: Math.round(chance(`request ${back} ${who} ${action} ${n}`) * 0xffffffff).toString(16).padStart(8, '0'),
        detail: action.startsWith('lookup') ? JSON.stringify({ found: 1 + Math.round(roll * 3), masked: who === 7 }) : action === 'explorer.query' ? JSON.stringify({ rows: Math.round(roll * 5000), elapsedMs: Math.round(200 + roll * 900) }) : null,
      })
    }
  }
}
log.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).forEach((entry, i) => { entry.entryId = `e-${log.length - i}` })
export const AUDIT = log

const integrity = () => ({ status: 'intact' as const, checkedAt: ago(0), sealed: log.length, unsealed: 0, unverifiable: 0, firstBrokenSeq: null, problem: null })
on('GET /audit/integrity', () => ({ ...integrity(), checkedAt: ago(23) }))
on('POST /audit/integrity/verify', integrity)
on('GET /audit/actions', () => [...new Set(log.map((e) => e.action))].sort())
on('GET /audit/export', () => ({ enabled: false, target: '', sentThrough: 0, sealedThrough: log.length, lastSuccessAt: null, failingSince: null, lastError: null, alertAfterMinutes: 30 }))
on('GET /audit', ({ query, empty }) => {
  const is = (name: string, value: string | number | null) => !query.get(name) || query.get(name) === String(value ?? '')
  const words = (query.get('search') ?? '').toLowerCase()
  const rows = empty ? [] : log.filter((e) => is('action', e.action) && is('category', e.category) && is('outcome', e.outcome) && is('actorUserId', e.actorUserId) && is('sourceIp', e.sourceIp) &&
    is('correlationId', e.correlationId) && (!query.get('actor') || e.actorName.includes(query.get('actor')!)) && (!words || `${e.actorName} ${e.action} ${e.targetName ?? ''} ${e.targetId ?? ''}`.toLowerCase().includes(words)))
  const { rows: items, ...rest } = page(rows, { page: query.get('page'), pageSize: query.get('pageSize') }, 50)
  return { items, ...rest, failures: rows.filter((e) => e.outcome === 'failure').length, denials: rows.filter((e) => e.outcome === 'denied').length }
})

// --- the systems that call the API ----------------------------------------------------------------------------------------

const SCOPES = [
  { scope: 'inventory.read', description: 'Look up the bindings, facts and history of a number, SIM or handset.' },
  { scope: 'changes.read', description: 'Read each day’s changes, page by page.' },
  { scope: 'events.read', description: 'Pull the event feed.' },
  { scope: 'events.declare', description: 'Declare an event, such as a SIM exchange, that PI could not see in the feed.' },
  { scope: 'quality.read', description: 'Read the feed’s quality signals.' },
]
const client = (id: number, clientId: string, displayName: string, description: string, scopes: string[], more: Partial<IntegrationClient> = {}): IntegrationClient => ({
  id, clientId, displayName, description, scopes, isActive: true, secretSetAt: ago(60 * DAY), lastTokenAt: ago(18), createdAt: ago(60 * DAY), createdBy: REZA, updatedAt: ago(20 * DAY), updatedBy: REZA,
  allowedNetworks: ['198.51.100.0/28'], secretExpiresAt: ago(-120 * DAY), ...more,
})
export const CLIENTS = [
  client(1, 'lodestone', 'Lodestone', wrote('Reads inventory facts and each day’s changes.', 'مشخصات موجودی و تغییرات هر روز را می‌خواند.'), ['inventory.read', 'changes.read', 'events.read']),
  client(2, 'tessera', 'Tessera', wrote('Asks for the facts of one SIM at a time.', 'هر بار مشخصات یک سیم‌کارت را می‌پرسد.'), ['inventory.read'], { secretExpiresAt: ago(-9 * DAY), lastTokenAt: ago(2 * DAY), allowedNetworks: ['198.51.100.32/28'] }),
  client(3, 'crm-events', 'CRM', wrote('Declares SIM exchanges at the counter.', 'تعویض سیم‌کارت در نمایندگی را اعلام می‌کند.'), ['events.declare'], { isActive: false, lastTokenAt: null, allowedNetworks: [] }),
]
on('GET /integration/clients', () => ({ clients: CLIENTS, scopes: SCOPES }))
