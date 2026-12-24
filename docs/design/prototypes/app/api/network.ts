/** The figures of the dashboards: today's population, its days, its brands and models. */
import type { CountBy, DailyChange, DailyChurn, DimensionCount, KpiSummary } from '@/api/dashboard'
import { ALL, modelsOf, segmentFilter } from './catalogue'
import { around, chance, DELIVERED, NEWEST, today, weekday } from './days'
import type { Model } from './models'
import { on } from './server'
import shapes from './shapes.json'

const ACTIVE = 110_500_000
/** How many of each unit one binding stands for, over the whole network. */
const PER_BINDING: Record<CountBy, number> = { bindings: 1, subscribers: 0.68, handsets: 0.741 }

/** What part of the network a filter leaves. The same filter always leaves the same part. */
const weigh = (models: Model[]) => models.reduce((sum, m) => sum + m.bindings, 0)
/** The models of the segment the dashboard is narrowed to, if it is. */
function inSegment(query: URLSearchParams): Model[] | null {
  const filter = segmentFilter(query.get('segment'))
  return filter && modelsOf(filter)
}
function part(query: URLSearchParams): number {
  let left = 1
  const vendor = query.get('vendor')
  if (vendor) left *= (shapes.vendors.find((v) => v.key === vendor)?.percent ?? 0.4) / 100
  const type = query.get('deviceType')
  if (type) left *= (shapes.deviceTypes.find((v) => v.key === type)?.percent ?? 0.4) / 100
  const system = query.get('operatingSystem')
  if (system) left *= (shapes.systems.find((v) => v.key === system)?.percent ?? 0.4) / 100
  if (query.get('tac')) left *= 0.0026
  if (query.get('msisdnPrefix')) left *= 0.09
  const models = inSegment(query)
  if (models) left *= weigh(models) / weigh(ALL)
  return left
}
const cut = (n: number, left: number) => (left === 1 ? n : Math.round((n * left) / 100) * 100)

on('GET /dashboard/kpi', ({ query }): KpiSummary => {
  const left = part(query)
  const unknown = 5_400_000
  const all = query.get('includeUnknownDevice') === 'true' && left === 1 ? ACTIVE + unknown : ACTIVE
  return {
    activeBindings: cut(all, left), distinctSubscribers: cut(75_000_000, left), distinctSims: cut(76_300_000, left), distinctDevices: cut(81_900_000, left),
    ...(today ? {} : { physicalPhones: cut(70_600_000, left), imeisPerPhone: 1.16 }),
    unknownDeviceBindings: unknown, malformedImeiBindings: 41_100, invalidImeiBindings: 224_000, setAsideBindings: 5_665_100,
    tacMatchedBindings: cut(110_376_000, left), tacCoveragePercent: 99.888, deliverySequence: 298, deliveryDate: NEWEST,
  }
})

const counted = (rows: DimensionCount[], query: URLSearchParams) => {
  const by = (query.get('countBy') ?? 'bindings') as CountBy
  const left = part(query)
  return rows.map((r) => ({ ...r, count: cut(Math.round(r.count * PER_BINDING[by]), left) }))
}
const RANKED: Record<string, DimensionCount[]> = {
  manufacturer: shapes.vendors, vendorCanonical: shapes.vendors, marketingName: shapes.modelsTop, tac: shapes.tacsTop,
  deviceType: shapes.deviceTypes, operatingSystem: shapes.systems,
}
/** A segment has its own makers and models, so its lists are counted from them. */
const OF: Record<string, (m: Model) => string> = {
  manufacturer: (m) => m.vendor, vendorCanonical: (m) => m.vendor, marketingName: (m) => `${m.brand} ${m.name}`.replace(/^(\S+) \1/i, '$1'), tac: (m) => m.tac, deviceType: (m) => m.type, operatingSystem: (m) => m.system,
}
function ranked(dimension: string, query: URLSearchParams): DimensionCount[] {
  const models = inSegment(query)
  if (!models) return counted(RANKED[dimension] ?? [], query)
  const sums = new Map<string, number>()
  for (const m of models) sums.set(OF[dimension]!(m), (sums.get(OF[dimension]!(m)) ?? 0) + m.bindings)
  const scale = (ACTIVE / weigh(ALL)) * PER_BINDING[(query.get('countBy') ?? 'bindings') as CountBy]
  return [...sums].map(([key, n]) => ({ key, count: Math.round((n * scale) / 100) * 100, percent: (n / weigh(models)) * 100 })).sort((a, b) => b.count - a.count)
}
on('GET /dashboard/top/:dimension', ({ at, query }) => ranked(at[0]!, query).slice(0, Number(query.get('limit') ?? 10)))
on('GET /dashboard/distribution/:dimension', ({ at, query }) => ranked(at[0]!, query))
on('GET /dashboard/device-class-mix', ({ query }) => counted(shapes.classMix, query))
on('GET /dashboard/capabilities', () => shapes.capabilities)

// --- by day ----------------------------------------------------------------------------------------------------------

/** 24 September carries two days, and one of them was shifted by a digit; the days around it are busy too. */
export const DOUBLED = '2026-09-24'
export const SHIFTED = '2026-09-25'
export const busy = (day: string) => (day === DOUBLED ? 1.72 : day === SHIFTED ? 1.35 : 1)

export const rowsOn = (day: string) => Math.round(around(`rows${day}`, weekday(day) === 5 ? 6_700_000 : 7_250_000, 0.09) * busy(day))
export const simChangesOn = (day: string) => {
  const usual = day < '2026-07-27' ? 2_900 : 11_500
  if (day === DOUBLED) return 113_000
  if (day === '2026-11-18') return 74_300
  return around(`sim${day}`, usual, 0.32)
}
export const handsetChangesOn = (day: string) => (day === DOUBLED ? 936_000 : day === '2026-10-14' ? 695_000 : around(`handset${day}`, 205_000, 0.2))

const changes: DailyChange[] = DELIVERED.map((date) => {
  const rows = rowsOn(date)
  const added = Math.round(rows * (0.492 + chance(`share${date}`) * 0.05))
  return {
    date, added, removed: rows - added, net: 2 * added - rows, activeBindings: null, redundantAdds: around(`re${date}`, 54_000, 0.2),
    orphanRemoves: around(`or${date}`, 121_000, 0.2), ineffective: 175_000, cumulative: null, unknownDeviceRows: around(`un${date}`, 260, 0.4),
  }
})
// The population of each day, worked back from today's: it grew from 104 to 110.5 million.
let population = ACTIVE
for (let i = changes.length - 1; i >= 0; i--) {
  changes[i]!.activeBindings = changes[i]!.cumulative = Math.round(population)
  population -= (6_500_000 / changes.length) * (0.2 + chance(`grow${changes[i]!.date}`) * 1.6)
}
on('GET /dashboard/daily-changes', () => changes)
/** Active bindings at the end of a day; of a missing day, of the one before it. */
export const populationOn = (day: string) => changes.filter((c) => c.date <= day).at(-1)?.activeBindings ?? changes[0]!.activeBindings!
on('GET /dashboard/daily-churn', (): DailyChurn[] =>
  DELIVERED.map((date) => ({ date, simChanges: simChangesOn(date), deviceChanges: handsetChangesOn(date) })))

on('GET /dashboard/vendor-movement', ({ query }) => {
  const rank = query.get('rank') ?? 'movement'
  const by = { movement: (r: any) => Math.abs(r.net), share: (r: any) => r.population, growth: (r: any) => r.populationChangePercent ?? -999 }[rank]!
  return {
    from: query.get('from') ?? '2026-09-02', to: query.get('to') ?? NEWEST, earliestAvailable: '2026-01-26', latestAvailable: NEWEST,
    networkPopulation: ACTIVE, networkPopulationAtStart: 108_300_000, networkChangePercent: 2.03, startIsInitialDump: false,
    rows: [...shapes.movement].sort((a, b) => by(b) - by(a)).slice(0, Number(query.get('limit') ?? 10)),
  }
})
