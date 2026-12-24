/** Network planning: the views as they are, the second SIM (NF-06), physical phones (NF-07), brands (NF-08) and one phone counted once (IM-13). */
import type { BrandRow, LifecycleView, PlanningBreakdownRow, PlanningClass, PlanningRun, PlanningTrendPoint } from '@/api/planning'
import { ago, around, chance, NEWEST, today } from './days'
import { MODELS, numberOf, pick } from './models'
import { ALL, modelsOf, segmentFilter } from './catalogue'
import { FileAnswer, on, page } from './server'
import shapes from './shapes.json'

/** Two runs that know which IMEIs are one phone, and one from before. */
const runs: PlanningRun[] = [
  { runId: 412, asOfSequence: 298, asOfDate: NEWEST, publishedAt: ago(60 * 26), hasNumbers: true, hasModelIndex: true, method: 2 },
  { runId: 397, asOfSequence: 287, asOfDate: '2026-11-19', publishedAt: ago(60 * 24 * 12), hasNumbers: true, hasModelIndex: true, method: 2 },
  { runId: 371, asOfSequence: 268, asOfDate: '2026-10-31', publishedAt: ago(60 * 24 * 32), hasNumbers: true, hasModelIndex: true, method: 2 },
]
const runOf = (query: URLSearchParams) => runs.find((r) => r.runId === Number(query.get('run'))) ?? runs[0]!
const knowsPairs = (run: PlanningRun) => !today && run.runId !== 371
/** Each run a little different from the newest. */
const drift = (run: PlanningRun) => ({ 412: 1, 397: 0.994, 371: 0.981 })[run.runId] ?? 1

/** What part of the numbers a filter leaves; the same filter always the same part. */
function part(query: URLSearchParams): number {
  const vendor = query.get('vendor')
  const model = query.get('model')
  const type = query.get('deviceType')
  const segment = segmentFilter(query.get('segment'))
  let left = 1
  if (vendor) left *= (shapes.vendors.find((v) => v.key.toLowerCase() === vendor.toLowerCase())?.percent ?? 0.6) / 100
  if (model) left *= 0.018
  if (type) left *= (shapes.deviceTypes.find((t) => t.key === type)?.percent ?? 0.6) / 100
  if (segment) left *= modelsOf(segment).reduce((sum, m) => sum + m.bindings, 0) / ALL.reduce((sum, m) => sum + m.bindings, 0)
  return left
}
const filtered = (query: URLSearchParams) => ['vendor', 'model', 'deviceType', 'segment'].some((name) => query.get(name))
const cut = (n: number, by: number) => (by === 1 ? n : Math.round(n * by))

/** Every count in a view, for a run and a filter. Shares, bands, codes and ids stay. */
const COUNTS = new Set(['numbers', 'bindings', 'handsets', 'totalNumbers', 'exposedGsmOnly', 'exposedIot', 'changes', 'upgrades', 'spells', 'changed', 'censored', 'notAssessedNumbers'])
function scaled<T>(value: T, by: number): T {
  if (by === 1) return value
  if (Array.isArray(value)) return value.map((v) => scaled(v, by)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, COUNTS.has(k) && typeof v === 'number' ? cut(v, by) : scaled(v, by)])) as T
  }
  return value
}

on('GET /planning/status', () => ({
  deployed: true, runs, running: null, stale: null, staleCode: null, dataThrough: NEWEST,
  catalogue: { tacVersionId: 11, parserVersion: 1, models: 273_395, unparsedModels: 715, volteMentions: 2 },
}))
for (const view of ['sunset', 'esim', 'bands', 'ntn', 'iot'] as const) {
  on(`GET /planning/${view}`, ({ query }) => {
    const run = runOf(query)
    const { trend, modelTrend, ...rest } = shapes[view] as any
    const by = part(query) * drift(run)
    return {
      run, filtered: filtered(query), ...scaled(rest, by),
      ...(trend ? { trend: classTrend(rest.classes, part(query)) } : {}), ...(modelTrend ? { modelTrend: scaled(modelTrend, part(query)) } : {}),
      ...(view === 'esim' && !today ? { certain: run.runId === 371 ? null : { sims: Math.round(2_870 * Math.min(1, by * 3)), models: 41 } } : {}),
      ...(view === 'bands' && !today ? matched(by) : {}),
    }
  })
}
/** Our own bands (IM-14): nobody has entered them, until somebody does. */
let ours: { lte: number[]; nr: number[] } = { lte: [], nr: [] }
on('PUT /planning/our-bands', ({ body }) => (ours = { lte: body.lte, nr: body.nr }))
function matched(by: number) {
  const total = shapes.bands.totalNumbers
  const classes = (kind: 'lte' | 'nr', mine: number[], rows: { band: number; numbers: number }[], silent: number) => {
    if (!mine.length) return []
    const held = mine.map((band) => rows.find((r) => r.band === band)?.numbers ?? 0)
    const most = Math.max(...rows.map((r) => r.numbers))
    const [least, best] = [Math.min(...held), Math.max(...held)]
    const every = Math.round(least * 0.985)
    const sizes = { all: every, some: Math.max(0, best - every), none: Math.max(0, most - best), 'no-bands': silent }
    const label = { all: `Every one of the operator's ${kind.toUpperCase()} bands`, some: 'Some of them', none: 'None of them', 'no-bands': `${kind === 'lte' ? 'LTE' : '5G'} stated, no band listed to match` }
    return (['all', 'some', 'none', 'no-bands'] as const).map((key) => ({ class: `${kind}-${key}`, label: label[key], numbers: cut(sizes[key], by), bindings: cut(sizes[key] * 1.2, by), handsets: cut(sizes[key] * 0.93, by), sharePercent: (sizes[key] / total) * 100 }))
  }
  const mark = (rows: any[], mine: number[]) => scaled(rows.map((r) => ({ ...r, operator: mine.includes(r.band) })), by)
  return {
    operatorLte: ours.lte, operatorNr: ours.nr, lteMatch: classes('lte', ours.lte, shapes.bands.lteBands, 121_000), nrMatch: classes('nr', ours.nr, shapes.bands.nrBands, 34_600),
    lteBands: mark(shapes.bands.lteBands, ours.lte), nrBands: mark(shapes.bands.nrBands, ours.nr), noData: shapes.bands.noData.filter((n) => n.topic !== "The operator's bands"),
  }
}

/** A point for each run, ending where the classes stand. */
function classTrend(classes: PlanningClass[], by: number): PlanningTrendPoint[] {
  return [...runs].reverse().flatMap((run) => classes.map((c) => ({
    method: 2, asOfSequence: run.asOfSequence, asOfDate: run.asOfDate, class: c.class,
    numbers: cut(c.numbers, by * drift(run) * (1 + (chance(run.runId + c.class) - 0.5) * 0.01)), bindings: cut(c.bindings, by * drift(run)),
  })))
}

// --- the second SIM --------------------------------------------------------------------------------------------------

const slot = (code: string, label: string, numbers: number, bindings: number, handsets: number): PlanningClass =>
  ({ class: code, label, numbers, bindings, handsets, sharePercent: Math.round((numbers / 75_000_000) * 10_000) / 100 })
const SLOTS = [
  slot('one-slot', 'Our SIM in one slot', 40_700_000, 57_300_000, 40_900_000),
  slot('both-slots', 'Our SIMs in both slots', 11_600_000, 26_800_000, 21_400_000),
  slot('single-sim', 'Phone with one IMEI', 16_900_000, 18_900_000, 14_100_000),
  slot('not-known', 'Second IMEI not known', 5_800_000, 7_500_000, 5_500_000),
]
on('GET /planning/slots', ({ query, empty }) => {
  const run = runOf(query)
  const by = part(query) * drift(run)
  const built = knowsPairs(run) && !empty
  return {
    run, filtered: filtered(query), built, totalNumbers: cut(75_000_000, by), classes: built ? scaled(SLOTS, by) : [],
    trend: built ? classTrend(SLOTS, part(query)).filter((p) => p.asOfSequence !== 268) : [], phones: built ? { handsets: cut(81_900_000, by), phones: cut(70_600_000, by) } : null, noData: [],
  }
})

// --- breakdowns, numbers and files -----------------------------------------------------------------------------------

/** Numbers on a phone of a model's year or older, or held since a month or longer (IM-15). */
function aged(code: string): number {
  const [by, upTo] = [code.slice(0, 5), code.slice(code.indexOf('-') + 1)]
  const rows = by === 'model' ? shapes.lifecycle.modelAge.filter((a) => /^\d{4}$/.test(a.key) && a.key <= upTo) : shapes.lifecycle.deviceAge.filter((a) => a.key === 'dump' || (upTo !== 'dump' && a.key <= upTo))
  return Math.round(rows.reduce((sum, a) => sum + a.handsets, 0) * 0.91)
}
const plain = (code: string, numbers: number): PlanningClass => ({ class: code, label: code, numbers, bindings: Math.round(numbers * 1.15), handsets: Math.round(numbers * 1.02), sharePercent: numbers / 750_000 })
const classOf = (view: string, code: string): PlanningClass =>
  view === 'age' ? plain(code, aged(code)) : code === 'iot-old' ? plain(code, 4_390_000) : listed(view, code)
const listed = (view: string, code: string): PlanningClass =>
  (view === 'slots' ? SLOTS : [...((shapes as any)[view]?.classes ?? []), ...((shapes as any)[view]?.notAssessable ?? [])]).find((c: PlanningClass) => c.class === code)
  ?? (view === 'iot' ? (shapes.iot.devices as PlanningClass) : { class: code, label: code, numbers: 1_200_000, bindings: 1_400_000, handsets: 1_100_000, sharePercent: 1.6 })
const queryOf = (body: any) => new URLSearchParams(Object.entries(body).filter(([, v]) => v).map(([k, v]) => [k, String(v)]))
/** What a campaign list of it would hold, narrowed the same way. */
export const classRows = (request: any) => cut(classOf(request.view, request.class).numbers, part(queryOf(request)))

function weights(view: string, code: string, by: string): { key: string; label: string; tac: string | null; weight: number }[] {
  const old = code === 'exposed' || view === 'iot' || view === 'age'
  const models = MODELS.filter((m) => (view === 'iot' ? /Modem|Dongle/.test(m.type) : old ? m.type !== 'Smartphone' : code === 'single-sim' ? m.imeis !== '2' : code === 'capable' ? /iPhone|S2|A5[56]/.test(m.name) : m.type === 'Smartphone'))
  if (by === 'tac') return models.map((m) => ({ key: m.tac, label: `${m.brand} ${m.name}`, tac: m.tac, weight: m.bindings }))
  if (by === 'model') {
    const names = new Map<string, number>()
    for (const m of models) names.set(m.name, (names.get(m.name) ?? 0) + m.bindings)
    return [...names].map(([name, weight]) => ({ key: name, label: name, tac: null, weight }))
  }
  if (by === 'year') return Array.from({ length: 13 }, (_, i) => 2014 + i).map((year) => ({ key: String(year), label: String(year), tac: null, weight: 12 - Math.abs(year - 2022.4) ** 1.35 }))
  if (by === 'deviceType') return shapes.deviceTypes.filter((t) => !old || t.key !== 'Smartphone').map((t) => ({ key: t.key, label: t.key, tac: null, weight: t.count }))
  const vendors = code === 'exposed' ? shapes.breakdown.exposed : code === 'capable' ? shapes.breakdown.capable : null
  if (vendors) return vendors.map((v) => ({ key: v.key, label: v.label, tac: null, weight: v.numbers }))
  return shapes.vendors.filter((v) => (view === 'iot') === /Quectel|SIMCom|Fibocom/.test(v.key)).map((v) => ({ key: v.key, label: v.key, tac: null, weight: v.count }))
}
on('GET /planning/breakdown', ({ query, empty }) => {
  const [view, code, by] = [query.get('view')!, query.get('class')!, query.get('by')!]
  const whole = classOf(view, code)
  const parts = weights(view, code, by).filter((w) => w.weight > 0)
  const total = parts.reduce((sum, p) => sum + p.weight, 0)
  // The models shown are the largest, not all of them: what they hold together is less than the class.
  const shown = by === 'tac' ? 0.19 : by === 'model' ? 0.46 : 0.985
  const left = part(query) * drift(runOf(query))
  const rows: PlanningBreakdownRow[] = parts.map((p) => {
    const share = (p.weight / total) * shown * (0.94 + chance(view + code + p.key) * 0.12) * left
    return { key: p.key, label: p.label, tac: p.tac, numbers: Math.round(whole.numbers * share), bindings: Math.round(whole.bindings * share), handsets: Math.round(whole.handsets * share) }
  })
  rows.sort((a, b) => (by === 'year' ? Number(b.key) - Number(a.key) : b.numbers - a.numbers))
  return { run: runOf(query), view, class: code, by, rows: empty ? [] : rows.slice(0, 50), total: empty ? 0 : by === 'tac' ? 24_310 : by === 'model' ? 9_120 : rows.length }
})
on('POST /planning/numbers', ({ body, empty }) => {
  const all = classOf(body.view, body.class)
  const whole = { ...all, numbers: cut(all.numbers, part(queryOf(body))) }
  const total = empty ? 0 : Math.min(whole.numbers, 10_000)
  const { rows, ...at } = page(Array.from({ length: total }, (_, i) => i), body)
  const kinds = weights(body.view, body.class, 'model').map((m) => m.label)
  return {
    run: runs.find((r) => r.runId === body.runId) ?? runs[0], class: body.class, masked: false, ...at, total: empty ? 0 : whole.numbers,
    rows: rows.map((i) => {
      const handsets = 1 + Math.floor(chance(`hs${i}`) * 2.4)
      return { msisdn: numberOf(`${body.view}${body.class}${i}`), reason: null, handsets, bindings: handsets, models: [...new Set(Array.from({ length: handsets }, (__, j) => pick(kinds, `${i}model${j}`)))] }
    }),
  }
})
for (const file of ['breakdown', 'lifecycle']) on(`POST /planning/${file}/export`, () => new FileAnswer('prototype.csv', 'This file is made up.\n'))

// --- lifecycle, with one phone counted as one ------------------------------------------------------------------------

const lifecycle = shapes.lifecycle as unknown as Omit<LifecycleView, 'run' | 'filtered' | 'pairedModels'>
const percent = (n: number, of: number) => Math.round((n / of) * 10_000) / 100
/** The same months counted the new way: a fifth fewer changes, and hardly any "to the same model again". */
function merged(): typeof lifecycle {
  const changes = Math.round(lifecycle.changes * 0.787)
  const share = { newer: 0.551, older: 0.4, 'not-stated': 0.011, 'same-model': 0.038 }
  const less = (from: string, to: string) => (from === to ? 0.7 : 0.83)
  const slower = (n: number | null) => (n === null ? null : Math.round(n * 78) / 100)
  return {
    ...lifecycle, changes,
    kinds: lifecycle.kinds.map((k) => ({ ...k, changes: Math.round(changes * share[k.kind]), sharePercent: percent(share[k.kind], 1) })),
    vendorMoves: lifecycle.vendorMoves.map((m) => ({ ...m, changes: Math.round(m.changes * less(m.from, m.to)), upgrades: Math.round(m.upgrades * 0.85) })).map((m) => ({ ...m, upgrades: Math.min(m.upgrades, Math.round(m.changes * 0.8)) })).sort((a, b) => b.changes - a.changes),
    modelMoves: lifecycle.modelMoves.map((m) => ({ ...m, changes: Math.round(m.changes * (m.from === m.to ? 0.24 : 0.86)), upgrades: Math.round(m.upgrades * 0.86) })).sort((a, b) => b.changes - a.changes),
    cohorts: lifecycle.cohorts.map((c) => ({
      ...c, changed: Math.round(c.changed * 0.785), censored: c.spells - Math.round(c.changed * 0.785), changedBy30: slower(c.changedBy30), changedBy90: slower(c.changedBy90), changedBy180: slower(c.changedBy180),
      upgradedBy90: slower(c.upgradedBy90), upgradedBy180: slower(c.upgradedBy180),
    })),
    notAssessedNumbers: Math.round(lifecycle.notAssessedNumbers * 1.02),
  }
}
const counted = merged()
on('GET /planning/lifecycle', ({ query, empty }) => {
  const run = runOf(query)
  const now = knowsPairs(run)
  return {
    run, filtered: filtered(query), ...scaled(now ? counted : lifecycle, part(query) * drift(run)), ...(empty ? { built: false } : {}),
    ...(today ? {} : { pairedModels: now ? 12_105 : null }),
  }
})

// --- brands ----------------------------------------------------------------------------------------------------------

/** People who changed a handset of each brand, how many of 100 stayed, and how much each brand draws from the others. */
const BRANDS: [brand: string, left: number, stayed: number, draws: number][] = [
  ['Samsung', 8_050_000, 42.6, 47], ['Xiaomi', 4_310_000, 32.5, 31], ['HMD', 2_080_000, 22.2, 7], ['Apple', 1_340_000, 40.2, 10], ['Huawei', 905_000, 8.8, 0.9],
  ['GLX', 356_000, 12.4, 1.6], ['Honor', 214_000, 9.7, 2.1], ['Realme', 131_000, 11.2, 1.3], ['LG', 96_000, 1.9, 0.05], ['Motorola', 74_000, 8.1, 0.5], ['Nokia', 61_000, 6.4, 0.2], ['Daria', 52_000, 10.6, 0.8],
]
const MONTHS = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
const sizeOf = (month: string) => ({ '2026-01': 0.022, '2026-05': 0.071, '2026-11': 0.094 })[month] ?? 0.1016 + (chance(month) - 0.5) * 0.02

export function brands(months: string[]): BrandRow[] {
  const size = 0.92 * months.reduce((sum, m) => sum + sizeOf(m), 0)
  const move = (from: string, to: string, by: number) => {
    const [, left, stayed] = BRANDS.find((b) => b[0] === from)!
    if (from === to) return left * (stayed / 100) * by
    const others = BRANDS.filter((b) => b[0] !== from).reduce((sum, b) => sum + b[3], 0)
    return left * (1 - stayed / 100) * by * (BRANDS.find((b) => b[0] === to)![3] / others)
  }
  const net = (brand: string, by: number) => BRANDS.filter((b) => b[0] !== brand).reduce((sum, b) => sum + move(b[0], brand, by) - move(brand, b[0], by), 0)
  return BRANDS.map(([brand, left, stayed]) => {
    const others = BRANDS.map((b) => b[0]).filter((b) => b !== brand)
    const list = (moves: (other: string) => number) => others.map((other) => ({ brand: other, changes: Math.round(moves(other)) })).sort((a, b) => b.changes - a.changes)
    const from = list((other) => move(other, brand, size))
    const to = list((other) => move(brand, other, size))
    const gained = from.reduce((sum, r) => sum + r.changes, 0)
    const lost = to.reduce((sum, r) => sum + r.changes, 0)
    return {
      brand, left: Math.round(left * size), stayed: Math.round(left * size * (stayed / 100)), gained, lost, net: gained - lost, from: from.slice(0, 5), to: to.slice(0, 5),
      months: MONTHS.map((month) => ({ month, stayedPercent: Math.round((stayed + (chance(brand + month) - 0.5) * 4) * 10) / 10, net: Math.round(net(brand, 0.92 * sizeOf(month))) })),
    }
  })
}
on('GET /planning/brands', ({ query, empty }) => {
  const run = runOf(query)
  const asked = query.get('month')
  const month = asked === 'latest' ? MONTHS.at(-1)! : asked
  const built = knowsPairs(run)
  const rows = empty || !built ? [] : brands(month ? [month] : MONTHS)
  return {
    run, built, months: built ? MONTHS : [], month: built ? month : null, changes: rows.reduce((sum, r) => sum + r.left, 0), sameModel: rows.length ? around(`same${month}`, month ? 62_000 : 646_000, 0.02) : 0, rows,
  }
})
