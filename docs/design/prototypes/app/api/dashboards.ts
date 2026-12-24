/** Dashboards: a person's own and the shared ones, their earlier versions, the official mark, what changed, and the figures asked about. */
import type { FigureAlert } from '@/api/alerts'
import type { DashboardDefaultInfo, DashboardDetail, DashboardVersion, VersionCard } from '@/api/dashboards'
import type { ChangeFact, Period, WhatChanged } from '@/api/whatChanged'
import { defaultConfig } from '@/features/dashboard/registry/contract'
import contract from '@/features/dashboard/registry/widget-contract.json'
import { getTemplate, instantiateTemplate } from '@/features/dashboard/templates'
import { cloneDefinition, type DashboardDefinition, type DashboardLens, type WidgetInstance } from '@/features/dashboard/types/definition'
import { ALL } from './catalogue'
import { ago, DELIVERED, median, NEWEST, shift, today } from './days'
import { populationOn, simChangesOn } from './network'
import { LENGTH, NEW_ENTRIES } from './risk'
import { ME, NIMA, on, Refusal, REZA, wrote } from './server'
import { grant, grantsOf } from './sharing'

const limits = {
  maxWidgets: 24, maxNameLength: 100, maxDescriptionLength: 1000, maxTitleLength: 120, maxSubtitleLength: 200, maxWidgetConfigBytes: 8192,
  maxDefinitionBytes: 131072, maxGrants: 100,
}
const KEPT = 15

let made = 0
const card = (type: string, title: string | null, config: Record<string, unknown>, at: [number, number, number, number], overrides: DashboardLens = {}): WidgetInstance => ({
  id: `w_proto${String(++made).padStart(4, '0')}`, type, configVersion: 1, title, subtitle: null, config: { ...defaultConfig(type), ...config }, overrides,
  layout: { x: at[0], y: at[1], w: at[2], h: at[3] },
})
const SPRING = '2027-03-20'
const ABOUT = wrote(
  'The population week by week, for the meeting on Sunday.\n\n- Look at **What changed** first; it names the cause where the figures show one.\n- A shaded day is a day whose file looked wrong: see [Data quality](/quality).\n- Before a campaign, count its audience in [Network planning](/planning).\n\nQuestions go to the planning team.',
  'جمعیت شبکه، هفته به هفته، برای جلسهٔ یکشنبه.\n\n- اول به **چه تغییر کرد** نگاه کنید؛ هر جا ارقام علت را نشان دهند، همان‌جا گفته می‌شود.\n- روز سایه‌دار روزی است که فایل آن غیرعادی بوده: [کیفیت داده](/quality) را ببینید.\n- پیش از هر کمپین، مخاطبان آن را در [برنامه‌ریزی شبکه](/planning) بشمارید.\n\nپرسش‌ها را از تیم برنامه‌ریزی بپرسید.',
)
const TEXT = today ? null : card('tools.text', wrote('What this dashboard is for', 'این داشبورد برای چیست'), { text: ABOUT }, [0, 0, 6, 5])
/** Today's interface has the same dashboard without what is new on it: the text, the goals and what changed. */
const aim = (config: Record<string, unknown>) => (today ? {} : config)
const BINDINGS = card('metric.kpi', 'Active bindings', { metric: 'activeBindings', ...aim({ goal: 115_000_000, goalDay: SPRING }) }, today ? [0, 0, 6, 4] : [6, 0, 3, 5])
const COVERAGE = card('metric.kpi', 'TAC coverage', { metric: 'tacCoveragePercent', precision: 2, ...aim({ goal: 99.9 }) }, today ? [6, 0, 6, 4] : [9, 0, 3, 5])
const TREND = card('population.trend', null, aim({ goal: 115_000_000, goalDay: SPRING }), [0, today ? 4 : 10, 12, 8])
const VENDORS = card('device.top', 'Top vendors', { dimension: 'vendorCanonical', limit: 10 }, [0, today ? 12 : 18, 6, 9])
const MODELS = card('device.top', wrote('Models that take an eSIM', 'مدل‌های سازگار با eSIM'), { dimension: 'marketingName', excludeUnknownBucket: true, limit: 10 }, [6, 18, 6, 9], { segment: '3' })
const CHANGED = today ? null : card('change.whatChanged', 'What changed', { over: 'month', limit: 6 }, [0, 5, 12, 5])
const of = (...widgets: (WidgetInstance | null)[]): DashboardDefinition =>
  ({ schemaVersion: 1, defaults: { countBy: 'bindings', includeUnknownDevice: false, range: 'all' }, refreshMinutes: 0, widgets: widgets.filter((w) => w !== null) })
const without = (w: WidgetInstance): WidgetInstance => ({ ...w, config: { ...w.config, ...aim({ goal: null, goalDay: null }) } })

const WEEKLY = of(TEXT, BINDINGS, COVERAGE, CHANGED, TREND, VENDORS, MODELS)
const BEFORE = of(TEXT, without(BINDINGS), without(COVERAGE), CHANGED, without(TREND), VENDORS, MODELS)
const PLAIN = of(without(BINDINGS), without(COVERAGE), without(TREND), VENDORS)
const template = (key: string) => instantiateTemplate(getTemplate(key)!, () => true).definition

const owner = { level: 'owner' as const, canEdit: true, canShare: true, canDelete: true, canDuplicate: true, canExportData: true }
const viewer = { level: 'viewer' as const, canEdit: false, canShare: false, canDelete: false, canDuplicate: true, canExportData: true }
function board(id: number, name: string, definition: DashboardDefinition, more: Partial<DashboardDetail> = {}): DashboardDetail {
  return {
    id, name, description: '', owner: { id: 1, displayName: ME }, definition, schemaVersion: 1, revision: 1, sourceTemplate: null, createdAt: ago(60 * 24 * 90), updatedAt: ago(60 * 26),
    updatedBy: ME, isFavorite: false, isDefault: false, grantCount: 0, access: owner, ...more,
  }
}
let boards: DashboardDetail[] = [
  board(41, wrote('Weekly population', 'جمعیت هفتگی'), today ? PLAIN : WEEKLY, { revision: 16, isFavorite: true, description: wrote('For the Sunday meeting', 'برای جلسهٔ یکشنبه') }),
  board(38, wrote('Autumn 5G campaign', 'کمپین پاییزی 5G'), of(without({ ...TREND, id: 'w_proto5001' }), { ...VENDORS, id: 'w_proto5002' }), { revision: 4, updatedAt: ago(60 * 24 * 9) }),
  board(35, wrote('Monthly figures for management', 'ارقام ماهانه برای مدیریت'), template('management'), { owner: { id: 2, displayName: REZA }, access: viewer, revision: 22, official: true, updatedAt: ago(60 * 24 * 4), updatedBy: REZA }),
  board(36, wrote('Security desk', 'میز امنیت'), template('security-risk'), { owner: { id: 3, displayName: NIMA }, access: viewer, revision: 7, updatedAt: ago(60 * 24 * 2), updatedBy: NIMA }),
]
grant('/dashboards/41', { type: 'user', id: 3, name: NIMA, detail: wrote('Data operations', 'عملیات داده') }, 60 * 24 * 40, 'editor')
grant('/dashboards/41', { type: 'role', id: 12, name: wrote('Viewer', 'بیننده'), detail: null }, 60 * 24 * 40)

let first: DashboardDefaultInfo = { dashboardId: null, templateKey: null }
const find = (id: string | undefined) => boards.find((d) => d.id === Number(id))
const shown = (d: DashboardDetail): DashboardDetail => ({ ...d, isDefault: first.dashboardId === d.id, grantCount: grantsOf(`/dashboards/${d.id}`).length })
const one = (id: string | undefined) => { const d = find(id); return d ? shown(d) : new Refusal(404, 'This dashboard no longer exists.') }
const change = (id: string | undefined, by: Partial<DashboardDetail>) => {
  boards = boards.map((d) => (d.id === Number(id) ? { ...d, ...by } : d))
  return one(id)
}
const summary = (d: DashboardDetail) => { const { definition, ...rest } = shown(d); return { ...rest, isShared: rest.grantCount > 0, widgetCount: definition.widgets.length } }
on('GET /dashboards', () => ({
  mine: boards.filter((d) => d.access.level === 'owner').map(summary), sharedWithMe: boards.filter((d) => d.access.level !== 'owner').map(summary), others: null, default: first, limits,
}))
on('POST /dashboards', ({ body }) => {
  const created = board(50 + boards.length, body.name, body.definition, { description: body.description ?? '', sourceTemplate: body.sourceTemplate ?? null, createdAt: ago(0), updatedAt: ago(0) })
  boards = [...boards, created]
  keep(created, { changed: [], added: [], removed: [], moved: 0, details: false })
  return created
})
on('PUT /dashboards/preferences/default', ({ body }) => { first = body })
on('GET /dashboards/widget-types', () => ({
  contractVersion: contract.contractVersion,
  types: Object.entries(contract.types).map(([type, { configVersion }]) => ({ type, configVersion, available: true, missingPermissions: [], availableOptions: null })),
}))

// --- Earlier versions ---------------------------------------------------------------------------------------------------
type Difference = Pick<DashboardVersion, 'added' | 'removed' | 'changed' | 'moved' | 'details'>
interface Kept { version: DashboardVersion; name: string; description: string; definition: DashboardDefinition }
const kept = new Map<number, Kept[]>()
const as = (w: WidgetInstance): VersionCard => ({ type: w.type, title: w.title })
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
function difference(a: DashboardDetail, b: Pick<DashboardDetail, 'definition' | 'name' | 'description'>): Difference {
  const old = new Map(a.definition.widgets.map((w) => [w.id, w]))
  const stayed = b.definition.widgets.filter((w) => old.has(w.id))
  const said = (w: WidgetInstance) => [w.title, w.subtitle, w.config, w.overrides]
  return {
    added: b.definition.widgets.filter((w) => !old.has(w.id)).map(as),
    removed: a.definition.widgets.filter((w) => !b.definition.widgets.some((x) => x.id === w.id)).map(as),
    changed: stayed.filter((w) => !same(said(old.get(w.id)!), said(w))).map(as),
    moved: stayed.filter((w) => !same(old.get(w.id)!.layout, w.layout)).length,
    details: !same([a.name, a.description, a.definition.defaults, a.definition.refreshMinutes], [b.name, b.description, b.definition.defaults, b.definition.refreshMinutes]),
  }
}
function keep(d: DashboardDetail, by: Difference, restoredFrom: number | null = null) {
  const version: DashboardVersion = { revision: d.revision, savedAt: ago(0), savedBy: ME, restoredFrom, ...by }
  kept.set(d.id, [{ version, name: d.name, description: d.description, definition: cloneDefinition(d.definition) }, ...(kept.get(d.id) ?? [])].slice(0, KEPT))
}
const none: Difference = { added: [], removed: [], changed: [], moved: 0, details: false }
const HISTORY: [days: number, who: string, by: Partial<Difference>, definition: DashboardDefinition, from?: number][] = today ? [] : [
  [1.1, ME, { changed: [as(BINDINGS), as(COVERAGE), as(TREND)] }, WEEKLY],
  [1.2, ME, { added: [as(TEXT!), as(CHANGED!), as(MODELS)], moved: 4 }, BEFORE],
  [7, ME, {}, PLAIN, 12],
  [7, NIMA, { removed: [as(TREND), as(VENDORS)], moved: 2 }, of(without(BINDINGS), without(COVERAGE))],
  [16, NIMA, { changed: [as(TREND)] }, PLAIN],
  [23, ME, { moved: 1 }, PLAIN], [30, ME, { details: true }, PLAIN], [37, ME, { changed: [as(VENDORS)] }, PLAIN], [44, ME, { moved: 3 }, PLAIN], [44, ME, { added: [as(VENDORS)] }, PLAIN],
  [51, NIMA, { changed: [as(COVERAGE)] }, PLAIN], [58, ME, { moved: 2 }, PLAIN], [66, ME, { added: [as(COVERAGE)] }, PLAIN], [72, ME, { details: true }, PLAIN], [80, ME, { changed: [as(TREND)] }, PLAIN],
]
kept.set(41, HISTORY.map(([days, who, by, definition, from], i) => ({
  version: { revision: 16 - i, savedAt: ago(days * 24 * 60), savedBy: who, restoredFrom: from ?? null, ...none, ...by }, name: boards[0]!.name, description: boards[0]!.description, definition,
})))
on('GET /dashboards/:id/versions', ({ at }) => ({ versions: (kept.get(Number(at[0])) ?? []).map((k) => k.version), kept: KEPT }))
on('GET /dashboards/:id/versions/:revision', ({ at }) => {
  const found = kept.get(Number(at[0]))?.find((k) => k.version.revision === Number(at[1]))
  if (!found) return new Refusal(404, 'Not found.')
  const { version: { revision, savedAt, savedBy }, ...rest } = found
  return { revision, savedAt, savedBy, ...rest }
})
on('POST /dashboards/:id/versions/:revision/restore', ({ at }) => {
  const d = find(at[0]); const found = kept.get(Number(at[0]))?.find((k) => k.version.revision === Number(at[1]))
  if (!d || !found) return new Refusal(404, 'Not found.')
  change(at[0], { name: found.name, description: found.description, definition: found.definition, revision: d.revision + 1, updatedAt: ago(0), updatedBy: ME })
  keep(find(at[0])!, none, found.version.revision)
  return one(at[0])
})

on('GET /dashboards/:id', ({ at }) => one(at[0]))
on('PUT /dashboards/:id', ({ at, body }) => {
  const before = find(at[0])
  if (!before) return one(at[0])
  const by = difference(before, body)
  change(at[0], { name: body.name, description: body.description, definition: body.definition, revision: body.expectedRevision + 1, updatedAt: ago(0), updatedBy: ME })
  keep(find(at[0])!, by)
  return one(at[0])
})
on('POST /dashboards/:id/duplicate', ({ at, body }) => {
  const from = find(at[0])!
  const copy = board(50 + boards.length, body.name ?? from.name, cloneDefinition(from.definition), { createdAt: ago(0), updatedAt: ago(0) })
  boards = [...boards, copy]
  return copy
})
on('DELETE /dashboards/:id', ({ at }) => { boards = boards.filter((d) => d.id !== Number(at[0])) })
for (const [path, key] of [['favorite', 'isFavorite'], ['official', 'official']] as const) {
  on(`PUT /dashboards/:id/${path}`, ({ at }) => { change(at[0], { [key]: true }) })
  on(`DELETE /dashboards/:id/${path}`, ({ at }) => { change(at[0], { [key]: false }) })
}

// --- What changed -------------------------------------------------------------------------------------------------------
const model = (name: string) => { const m = ALL.find((x) => x.name === name) ?? ALL[0]!; return { tac: m.tac, name: `${m.brand} ${m.name}`.replace(/^(\S+) \1/i, '$1') } }
const RISKIEST = Object.entries(LENGTH).sort((a, b) => b[1].fresh - a[1].fresh)[0]!
export function factsOf(from: string, to: string, month: boolean): ChangeFact[] {
  const now = populationOn(to); const then = populationOn(from)
  const usual = median(DELIVERED.slice(-60).map(simChangesOn))
  const busiest = DELIVERED.filter((d) => d > from && d <= to).sort((a, b) => simChangesOn(b) - simChangesOn(a))[0] ?? to
  const often = simChangesOn(busiest) / usual
  return [
    { kind: 'population', change: now - then, percent: ((now - then) / then) * 100, total: now },
    { kind: 'maker', vendor: 'Samsung', change: Math.round((now - then) * 0.46), share: 46, models: [model('Galaxy A16').name, model('Galaxy A56 5g').name] },
    { kind: 'model', ...model('Galaxy A26 5g'), percent: month ? 31.4 : 8.2, total: 612_300 },
    ...(often > 2 ? [{ kind: 'busyDay' as const, what: 'simChanges' as const, day: busiest, count: simChangesOn(busiest), times: often, flagged: false }] : []),
    { kind: 'entered', ...model('Redmi A3'), place: 18 },
    { kind: 'newModel', ...model('Honor 400'), handsets: month ? 6_480 : 1_930 },
    { kind: 'risk', entries: month ? NEW_ENTRIES * 9 : NEW_ENTRIES * 3, rule: RISKIEST[0], ofRule: month ? RISKIEST[1].fresh * 9 : RISKIEST[1].fresh * 3 },
  ]
}
const BACK: Record<Period, number> = { day: 1, week: 7, month: 30 }
on('GET /dashboard/what-changed', ({ query, empty }): WhatChanged => {
  const period = (query.get('period') ?? 'week') as Period
  const from = shift(NEWEST, -BACK[period])
  return { from, to: NEWEST, facts: empty ? [] : factsOf(from, NEWEST, period === 'month').slice(period === 'day' ? 2 : 0) }
})

// --- Figures asked about ------------------------------------------------------------------------------------------------
let alerts: FigureAlert[] = [
  { id: 3, metric: 'activeBindings', filter: {}, rule: 'above', value: 110_000_000, now: populationOn(NEWEST), told: { day: NEWEST, figure: populationOn(NEWEST) } },
  { id: 2, metric: 'distinctDevices', filter: { vendor: 'Samsung' }, rule: 'moves', value: 1, now: 36_300_000, told: null },
  { id: 1, metric: 'tacCoveragePercent', filter: {}, rule: 'below', value: 99.5, now: 99.888, told: null },
]
on('GET /alerts', ({ empty }) => ({ alerts: empty ? [] : alerts, most: 20 }))
on('POST /alerts', ({ body }) => {
  const added: FigureAlert = { id: Math.max(0, ...alerts.map((a) => a.id)) + 1, ...body, now: body.metric === 'tacCoveragePercent' ? 99.888 : 110_500_000, told: null }
  alerts = [added, ...alerts]
  return added
})
on('PUT /alerts/:id', ({ at, body }) => Object.assign(alerts.find((a) => a.id === Number(at[0]))!, { rule: body.rule, value: body.value }))
on('DELETE /alerts/:id', ({ at }) => { alerts = alerts.filter((a) => a.id !== Number(at[0])) })
