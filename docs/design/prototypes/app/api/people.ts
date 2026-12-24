/** The person signed in, what the bell says, the notes on days, and the files of identifiers. */
import type { DashboardDefaultInfo, DashboardDetail } from '@/api/dashboards'
import type { ChartNote } from '@/api/notes'
import type { IdentifierExport } from '@/api/identifierExports'
import type { Notification, NotificationKind } from '@/api/notifications'
import contract from '@/features/dashboard/registry/widget-contract.json'
import { ago, HELD, NEWEST, shift } from './days'
import { onList } from './campaigns'
import { hooks } from './server'
import { classRows } from './planning'
import { NEW_ENTRIES } from './risk'
import { chosen, FileAnswer, ME, NIMA, on, Refusal, REZA, rowsOf, wrote } from './server'

// --- the person ------------------------------------------------------------------------------------------------------

/** Everything the changed pages ask for: Sara may open every page there is. */
const permissions = [
  'dashboard.share', 'dashboard.manage', 'user.view', 'user.manage', 'role.view', 'role.manage', 'audit.view', 'system.admin', 'integration.manage',
  'dashboard.view', 'dashboard.create', 'dashboard.edit', 'lookup.subscriber', 'lookup.imsi', 'lookup.imei', 'identifier.reveal',
  'data.export', 'explorer.query', 'risk.view', 'case.view', 'case.work', 'extract.issue', 'catalogue.manage', 'planning.view', 'campaign.export', 'campaign.approve', 'note.write', 'device.view',
  'device.identifiers', 'import.view', 'import.upload.sqm', 'import.upload.tac', 'import.reprocess', 'import.cancel', 'tac.activate',
]
let appearance: Record<string, string> = { language: chosen.language, theme: chosen.theme }
on('GET /auth/me', () => ({
  id: 1, username: 'sara', displayName: ME, email: null, jobTitle: null, phone: null, mustChangePassword: false, permissions, roles: ['Administrator'],
  lastLoginAt: ago(35), previousLoginAt: ago(1500), lastLoginIp: null, passwordUpdatedAt: ago(60 * 24 * 40), activeSessions: 1,
  sessionIdleExpiresAt: ago(-60), sessionAbsoluteExpiresAt: ago(-600), emailVerified: false, phoneVerified: false,
  twoStepEnabled: true, mustSetUpTwoStep: false, appearance,
}))
on('PUT /auth/me/appearance', ({ body }) => { appearance = { ...appearance, ...(body?.appearance ?? body) }; return { appearance } })
on('GET /auth/me/two-step', () => ({ available: true, enabled: true, enabledAt: ago(60 * 24 * 40), recoveryCodesLeft: 8, required: true }))
on('GET /auth/me/sessions', () => [])
on('GET /auth/options', () => ({
  recoverByEmail: false, recoverBySms: false, twoStepAvailable: true, rememberDays: 30, codeMinutes: 10, captchaRequired: false, twoStepRequiredForEveryone: true,
}))

// --- dashboards ------------------------------------------------------------------------------------------------------

const limits = {
  maxWidgets: 24, maxNameLength: 100, maxDescriptionLength: 1000, maxTitleLength: 120, maxSubtitleLength: 200, maxWidgetConfigBytes: 8192,
  maxDefinitionBytes: 131072, maxGrants: 100,
}
/** The dashboards made while looking. A reload forgets them, like everything else here. */
let own: DashboardDetail[] = []
let first: DashboardDefaultInfo = { dashboardId: null, templateKey: null }
const one = (id: string | undefined) => own.find((d) => d.id === Number(id)) ?? new Refusal(404, 'This dashboard no longer exists.')
const change = (id: string | undefined, by: Partial<DashboardDetail>) => {
  own = own.map((d) => (d.id === Number(id) ? { ...d, ...by } : d))
  return one(id)
}
on('GET /dashboards', () => ({
  mine: own.map(({ definition, ...d }) => ({ ...d, isShared: false, isDefault: first.dashboardId === d.id, widgetCount: definition.widgets.length })),
  sharedWithMe: [], others: null, default: first, limits,
}))
on('POST /dashboards', ({ body }) => {
  const made: DashboardDetail = {
    id: 41 + own.length, name: body.name, description: body.description ?? '', owner: { id: 1, displayName: ME }, definition: body.definition, schemaVersion: body.definition.schemaVersion, revision: 1,
    sourceTemplate: body.sourceTemplate ?? null, createdAt: ago(0), updatedAt: ago(0), updatedBy: ME, isFavorite: false, isDefault: false, grantCount: 0,
    access: { level: 'owner', canEdit: true, canShare: true, canDelete: true, canDuplicate: true, canExportData: true },
  }
  own = [...own, made]
  return made
})
on('PUT /dashboards/preferences/default', ({ body }) => { first = body })
on('GET /dashboards/widget-types', () => ({
  contractVersion: contract.contractVersion,
  types: Object.entries(contract.types).map(([type, { configVersion }]) => ({ type, configVersion, available: true, missingPermissions: [], availableOptions: null })),
}))
on('GET /dashboards/:id', ({ at }) => one(at[0]))
on('PUT /dashboards/:id', ({ at, body }) => change(at[0], { name: body.name, description: body.description, definition: body.definition, revision: body.expectedRevision + 1, updatedAt: ago(0) }))
on('DELETE /dashboards/:id', ({ at }) => { own = own.filter((d) => d.id !== Number(at[0])) })
on('PUT /dashboards/:id/favorite', ({ at }) => { change(at[0], { isFavorite: true }) })
on('DELETE /dashboards/:id/favorite', ({ at }) => { change(at[0], { isFavorite: false }) })

// --- the bell (NF-13) ------------------------------------------------------------------------------------------------

const told = (id: number, kind: NotificationKind, minutes: number, read: boolean, facts: Notification['facts'], to: string): Notification =>
  ({ id, kind, raisedAt: ago(minutes), read, facts, to })
const notifications = [
  told(612, 'importHeld', 42, false, { file: `daily_subs_device_sim_info_${HELD}.csv`, day: HELD }, '/imports/9412'),
  told(611, 'exportWaiting', 190, false, { person: NIMA, n: 18_400 }, '/settings/identifier-exports'),
  told(610, 'riskReady', 60 * 20, false, { day: NEWEST, n: NEW_ENTRIES }, '/risk'),
  told(608, 'planningReady', 60 * 26, true, { day: NEWEST }, '/planning'),
  told(607, 'dayFlagged', 60 * 29, true, { day: NEWEST, checks: ['MultiNumberSim'] }, '/quality'),
  told(604, 'exportDecided', 60 * 52, true, { person: REZA, decision: 'approved' }, '/settings/identifier-exports'),
  told(599, 'feedMissing', 60 * 24 * 6, true, { day: '2026-08-16' }, '/imports'),
  told(591, 'feedLate', 60 * 24 * 9, true, { day: shift(NEWEST, -9), n: 36 }, '/imports'),
]
const off = new Set<NotificationKind>(['planningReady'])
const kinds: NotificationKind[] = [
  'feedLate', 'feedMissing', 'importFailed', 'importHeld', 'dayFlagged', 'riskReady', 'planningReady', 'exportWaiting', 'exportDecided', 'backupOverdue',
]
on('GET /notifications', ({ empty }) => {
  const items = empty ? [] : notifications
  return { items, unread: items.filter((n) => !n.read).length }
})
on('POST /notifications/read', ({ body }) => {
  for (const n of notifications) if (body.ids === null || body.ids.includes(n.id)) n.read = true
})
on('GET /notifications/choices', () => ({ kinds: kinds.map((kind) => ({ kind, on: !off.has(kind) })) }))
on('PUT /notifications/choices', ({ body }) => { off.clear(); for (const kind of body.off) off.add(kind) })

// --- notes on days (NF-17) -------------------------------------------------------------------------------------------

const note = (id: number, day: string, text: string, author: string): ChartNote =>
  ({ id, day, kind: 'person', text, facts: {}, author, mine: author === ME })
let notes: ChartNote[] = [
  note(1, '2026-03-21', wrote('Nowruz holidays began', 'آغاز تعطیلات نوروز'), REZA),
  note(2, '2026-05-08', wrote('The source moved to new servers: no files until 18 May', 'انتقال منبع به کارگزارهای جدید، بدون فایل تا ۲۸ اردیبهشت'), NIMA),
  note(3, '2026-09-24', wrote('Two days sent together, so everything looks doubled', 'دو روز با هم فرستاده شد و همه چیز دو برابر دیده می‌شود'), ME),
  { id: 4, day: '2026-10-10', kind: 'countingMethod', text: null, facts: {}, author: null, mine: false },
  { id: 5, day: '2026-11-10', kind: 'gsmaVersion', text: null, facts: { version: '2026.11.09' }, author: null, mine: false },
  note(6, '2026-11-20', wrote('The autumn 5G campaign began', 'آغاز کمپین پاییزی 5G'), REZA),
]
on('GET /notes', ({ empty }) => (empty ? [] : [...notes].sort((a, b) => a.day.localeCompare(b.day))))
on('POST /notes', ({ body }) => {
  const id = Math.max(...notes.map((n) => n.id)) + 1
  notes.push(note(id, body.day, body.text, ME))
  return { id }
})
on('DELETE /notes/:id', ({ at }) => { notes = notes.filter((n) => n.id !== Number(at[0])) })

// --- files of identifiers (NF-24) -----------------------------------------------------------------------------------

const asked = (more: Partial<IdentifierExport> & Pick<IdentifierExport, 'id' | 'subject' | 'rowCount' | 'purpose' | 'requestedBy' | 'status'>): IdentifierExport => ({
  identifiers: ['msisdn'], requestedAt: ago(200), needsApproval: true, decidedBy: null, decidedAt: null, decisionNote: null, expiresAt: null,
  downloads: 0, canDownload: false, canDecide: false, ...more,
})
const campaign = (view: 'sunset' | 'esim' | 'slots' | 'age' | 'iot', planningClass: string, vendor: string | null = null) => ({
  source: 'campaign' as const, view, class: planningClass, reason: null, filter: { vendor, model: null, deviceType: null }, asOfSequence: 298, asOfDate: NEWEST,
})
const requests: IdentifierExport[] = [
  asked({
    id: 88, subject: campaign('sunset', 'exposed', 'HMD'), rowCount: 18_400, requestedBy: NIMA, requestedAt: ago(190), status: 'pending', canDecide: true,
    purpose: wrote('The 2G and 3G migration campaign, first wave', 'موج اول کمپین مهاجرت از 2G و 3G'),
  }),
  asked({
    id: 87, subject: { source: 'explorer', dataset: 'Events', conditions: ['Date', 'Brand'] }, rowCount: 9_700, requestedBy: ME, requestedAt: ago(260), status: 'pending',
    identifiers: ['msisdn', 'imsi'], purpose: wrote('SIMs that moved to new handsets in the autumn campaign', 'سیم‌کارت‌هایی که در کمپین پاییز به گوشی تازه رفته‌اند'),
  }),
  asked({
    id: 86, subject: { source: 'risk', rule: 'HighDeviceCount30', view: 'risk', asOf: NEWEST }, rowCount: 402, requestedBy: ME, requestedAt: ago(60 * 5), status: 'approved',
    needsApproval: false, identifiers: ['imsi'], downloads: 1, canDownload: true, expiresAt: ago(-60 * 67), purpose: wrote('SIMs the security office asked about', 'سیم‌کارت‌هایی که دفتر امنیت خواسته است'),
  }),
  asked({
    id: 84, subject: campaign('esim', 'capable'), rowCount: 41_000, requestedBy: ME, requestedAt: ago(60 * 54), status: 'approved', decidedBy: REZA, decidedAt: ago(60 * 52),
    canDownload: true, expiresAt: ago(-60 * 20), purpose: wrote('Offer an eSIM to people whose phone takes one', 'پیشنهاد eSIM به دارندگان گوشی سازگار'),
  }),
  asked({
    id: 83, subject: { source: 'explorer', dataset: 'Bindings', conditions: ['TAC'] }, rowCount: 10_000, requestedBy: NIMA, requestedAt: ago(60 * 80), status: 'rejected',
    decidedBy: REZA, decidedAt: ago(60 * 76), decisionNote: wrote('Counts are enough for this; no numbers are needed', 'برای این کار شمارش کافی است و به شماره‌ها نیازی نیست'),
    identifiers: ['msisdn', 'imei'], purpose: wrote('Check how many people have the A12', 'بررسی تعداد دارندگان A12'),
  }),
]
const allowance = { rows: 10_000, taken: 402 }

on('GET /identifier-exports', ({ empty }) => ({ requests: empty ? [] : requests, allowance, campaignThreshold: 0, validHours: 72 }))
/** The list as it is today: campaign lists alone, asked for the same way. */
on('GET /campaign-exports', ({ empty }) => ({
  requests: empty ? [] : requests.filter((r) => r.subject.source === 'campaign' && r.subject.view !== 'slots').map(({ subject, identifiers: _, ...r }) => ({ ...r, ...subject })),
  approvalThreshold: 0, validHours: 72,
}))

rowsOf['campaign'] = (r) => {
  const { filter, ...rest } = campaign(r.view, r.class, r.vendor ?? null)
  return {
    rows: classRows(r), identifiers: ['msisdn'], held: r.holdBack,
    subject: { ...rest, reason: r.reason ?? null, filter: { ...filter, model: r.model ?? null, deviceType: r.deviceType ?? null, segment: r.segment ? hooks.segmentNames()[r.segment - 1] ?? null : null } },
  }
}

function request(body: any) {
  const what = rowsOf[body.source]!(body)
  const needsApproval = body.source === 'campaign' || what.rows > allowance.rows - allowance.taken
  if (!needsApproval) allowance.taken += what.rows
  const calls = body.source === 'campaign' ? what.rows - onList(what.rows, body.class) : what.rows
  const heldBack = what.held ? Math.round(calls / 10) : 0
  const made = asked({
    id: requests[0]!.id + 1, subject: what.subject, identifiers: what.identifiers, rowCount: calls - heldBack, ...(heldBack ? { heldBack } : {}), purpose: body.purpose, requestedBy: ME, requestedAt: ago(0),
    needsApproval, status: needsApproval ? 'pending' : 'approved', canDownload: !needsApproval, expiresAt: needsApproval ? null : ago(-60 * 72),
  })
  requests.unshift(made)
  return made
}
on('POST /identifier-exports', ({ body }) => request(body))
on('POST /campaign-exports', ({ body }) => request({ ...body, source: 'campaign' }))
for (const root of ['/identifier-exports', '/campaign-exports']) {
  for (const verdict of ['approve', 'reject'] as const) {
    on(`POST ${root}/:id/${verdict}`, ({ at, body }) => {
      const found = requests.find((r) => r.id === Number(at[0]))
      if (!found) return new Refusal(404, 'Not found.')
      Object.assign(found, {
        status: verdict === 'approve' ? 'approved' : 'rejected', decidedBy: ME, decidedAt: ago(0), decisionNote: body?.note || null, canDecide: false,
        expiresAt: verdict === 'approve' ? ago(-60 * 72) : null,
      })
      return found
    })
  }
  on(`POST ${root}/:id/withdraw`, ({ at }) => {
    const found = requests.find((r) => r.id === Number(at[0]))!
    Object.assign(found, { status: 'withdrawn', canDownload: false })
    return found
  })
  on(`POST ${root}/:id/download`, ({ at }) => {
    const found = requests.find((r) => r.id === Number(at[0]))!
    found.downloads++
    return new FileAnswer('prototype.csv', 'This file is made up and holds no identifiers.\n')
  })
}
