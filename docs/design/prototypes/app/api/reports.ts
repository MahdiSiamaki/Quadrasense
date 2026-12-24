/** The monthly reports (NF-15): each month's figures, from the days the other answers draw. */
import type { MonthlyReport, MonthlyReportRow, ReportCount } from '@/api/reports'
import { factsOf } from './dashboards'
import { between, chance, DELIVERED, FIRST, MISSING, NEWEST, shift } from './days'
import { populationOn, simChangesOn } from './network'
import { notesOf } from './people'
import { brands } from './planning'
import { days as quality } from './quality'
import { LENGTH } from './risk'
import { FileAnswer, on, Refusal } from './server'
import shapes from './shapes.json'

const MONTHS = [...new Set(DELIVERED.map((day) => day.slice(0, 7)))].reverse()
const nextMonth = (month: string) => shift(`${month}-28`, 5).slice(0, 7)
function row(month: string): MonthlyReportRow {
  const days = DELIVERED.filter((day) => day.startsWith(month))
  const [from, to] = [days[0]!, days.at(-1)!]
  const first = month === FIRST.slice(0, 7)
  const before = populationOn(shift(from, -1))
  const now = populationOn(to)
  const whole = between(first ? FIRST : `${month}-01`, shift(`${nextMonth(month)}-01`, -1)).filter((day) => day <= NEWEST)
  return {
    month: `${month}-01`, from, to, writtenAt: `${shift(to, 1)}T06:42:00Z`, activeBindings: now, change: first ? null : now - before, percent: first ? null : ((now - before) / before) * 100,
    files: days.length, expected: whole.length, flaggedDays: quality.filter((d) => d.date.startsWith(month) && d.flagged).length,
  }
}
on('GET /reports', ({ empty }) => (empty ? [] : MONTHS.map(row)))

/** How much each grew in a month, in percent: made up, but the same every time it is asked. */
const GROWTH: Record<string, number> = { Samsung: 0.7, Xiaomi: 0.9, Apple: 1.4, HMD: -0.6, Huawei: -1.9, 'Galaxy A12': -1.1, 'Galaxy A13': -0.4, 'Galaxy A16': 9.8, 'Galaxy A15': 2.1 }
const was = (list: { key: string; count: number }[], month: string): ReportCount[] => list.map(({ key, count }) => {
  const grew = GROWTH[key] ?? (chance(key + month) - 0.45) * 3
  return { name: key, now: count, before: Math.round(count / (1 + grew / 100)) }
})
on('GET /reports/:month', ({ at }): MonthlyReport | Refusal => {
  const month = at[0]!
  if (!MONTHS.includes(month)) return new Refusal(404, 'There is no report for this month.')
  const r = row(month)
  const start = shift(r.from, -1)
  const days = DELIVERED.filter((day) => day.startsWith(month))
  const all = quality.filter((d) => d.date.startsWith(month))
  const checks = [...new Set(all.flatMap((d) => [...d.findings.filter((f) => f.flagged).map((f) => f.check as string), ...(d.unusual ?? []).map((u) => u.measure as string)]))]
  const scale = r.activeBindings / 110_500_000
  const figure = (name: string, share: number): ReportCount => ({ name, now: Math.round((r.activeBindings * share) / 100) * 100, before: r.change === null ? null : Math.round(((r.activeBindings - r.change) * share * 0.9995) / 100) * 100 })
  const moved = brands([month])
  const sum = (of: (day: string) => number) => days.reduce((total, day) => total + of(day), 0)
  return {
    ...r, facts: r.change === null ? [] : factsOf(start, r.to, true).slice(0, 5),
    figures: [{ name: 'activeBindings', now: r.activeBindings, before: r.change === null ? null : r.activeBindings - r.change }, figure('distinctSubscribers', 0.679), figure('distinctSims', 0.6905), figure('distinctDevices', 0.7412), figure('physicalPhones', 0.6389)],
    days: days.map((date) => ({ date, activeBindings: populationOn(date) })),
    makers: was(shapes.vendors.slice(0, 5), month), models: was(shapes.modelsTop.slice(0, 5), month),
    abilities: ([['lte', 86.7, 0.4], ['fiveG', 19.6, 0.7], ['esim', 6.3, 0.2], ['satellite', 0.1, 0]] as const).map(([name, now, grew]) => ({ name, now, before: r.change === null ? null : now - grew })),
    exposed: { name: 'exposed', now: Math.round(9_840_000 / scale), before: Math.round(9_962_000 / scale) },
    simChanges: sum(simChangesOn), handsetChanges: Math.round(moved.reduce((total, b) => total + b.left, 0) * 1.03),
    brands: moved.slice(0, 5).map(({ brand, left, stayed, net }) => ({ brand, left, stayed, net })),
    risk: Object.entries(LENGTH).map(([rule, l]) => ({ rule, listed: l.listed, fresh: Math.round(l.fresh * (7 + chance(rule + month) * 4)) })),
    cases: { opened: 9, confirmed: 1, dismissed: 1, open: 7 },
    missing: MISSING.filter((day) => day.startsWith(month)),
    flagged: checks.map((check) => ({ check, days: all.filter((d) => d.findings.some((f) => f.check === check && f.flagged) || d.unusual?.some((u) => u.measure === check)).map((d) => d.date) })),
    notes: notesOf(month), leftOut: [], importedAgain: [],
  }
})
on('POST /reports/:month/export', () => new FileAnswer('prototype.csv', 'This file is made up.\n'))
