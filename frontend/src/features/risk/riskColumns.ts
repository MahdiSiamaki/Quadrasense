import type { RiskListResult } from '@/api/risk'

// The server owns the order. The two rules without a stored raw count
// continue to sort on the clean count in the data-quality view.
const rules: Record<string, [string, ...string[]]> = {
  SharedImeiSims30: ['sims30', 'numbers30', 'maxSimsOneDay30', 'addDays30'],
  SharedImeiNumbers30: ['numbers30', 'sims30', 'maxSimsOneDay30', 'addDays30'],
  SharedImeiSimsEver: ['simsEver', 'numbersEver', 'notRemovedDated', 'notRemovedDump'],
  SharedImeiSimsNotRemoved: ['notRemovedDated', 'simsEver', 'numbersEver', 'notRemovedDump'],
  HighDeviceCount30: ['imeis30', 'tacs20', 'maxImeisOneDay30', 'addDays30'],
  RapidDeviceChange7: ['imeis7', 'tacs20', 'maxImeisOneDay30', 'addDays30'],
  Randomisation20: ['imeis20', 'tacs20', 'maxImeisOneDay30', 'addDays30'],
  RepeatedSimChange7: ['changes7', 'changes7Raw', 'lastChange'],
}

const raw: Record<string, string> = {
  sims30: 'sims30Raw', imeis30: 'imeis30Raw', imeis7: 'imeis7Raw', changes7: 'changes7Raw',
}

export function riskColumns(page: RiskListResult, compact: boolean) {
  const measures = rules[page.rule] ?? []
  const first = measures[0] ?? ''
  const before = page.view === 'dataQuality' ? raw[first] : undefined
  const figures = before ? [before, ...measures.filter(key => key !== before)] : measures
  const shown = compact ? figures.slice(0, -2) : figures
  const details = page.columns.filter(c => !shown.includes(c.name) &&
    !(c.name === 'maxDay30' && shown.includes('maxImeisOneDay30')))
  return { shown, details, sort: before ?? first }
}
