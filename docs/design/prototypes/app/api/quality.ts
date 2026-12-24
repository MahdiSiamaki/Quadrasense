/** The feed's checks by day, and each file against the files before it (IM-19). */
import type { FeedQualityCheck, FeedQualityDay, FileMeasureDay, FileMeasureName, FileMeasures } from '@/api/quality'
import { ago, around, chance, DELIVERED, median, NEWEST, today } from './days'
import { DOUBLED, handsetChangesOn, rowsOn, SHIFTED, simChangesOn } from './network'
import { hooks, on } from './server'
import shapes from './shapes.json'

const NAMES: FileMeasureName[] = ['rows', 'simChanges', 'handsetChanges']
const VALUE: Record<FileMeasureName, (day: string) => number> = { rows: rowsOn, simChanges: simChangesOn, handsetChanges: handsetChangesOn }

/** The middle of the 28 files before, and eight times their usual spread. Fewer than 14 files before: no answer. */
function against(measure: FileMeasureName): FileMeasureDay[] {
  const values = DELIVERED.map(VALUE[measure])
  return DELIVERED.map((date, i) => {
    const before = values.slice(Math.max(0, i - 28), i)
    if (before.length < 14) return { date, value: values[i]!, usual: null, low: null, high: null, flagged: false }
    const usual = median(before)
    const spread = Math.max(median(before.map((v) => Math.abs(v - usual))) * 1.4826, usual * 0.02)
    const low = Math.max(0, Math.round(usual - 8 * spread))
    const high = Math.round(usual + 8 * spread)
    return { date, value: values[i]!, usual: Math.round(usual), low, high, flagged: values[i]! < low || values[i]! > high }
  })
}
const measures = NAMES.map((measure) => ({ measure, days: against(measure) }))
on('GET /quality/file-measures', ({ empty }): FileMeasures => ({ files: 28, measures: empty ? NAMES.map((measure) => ({ measure, days: [] })) : measures }))

const THRESHOLDS: Record<FeedQualityCheck, { usual: number; limit: number; say: (share: string, n: string) => string }> = {
  ShiftedImei: { usual: 0.00089, limit: 0.00443, say: (s, n) => `${s} of rows (${n}) carry an IMEI that looks shifted by one digit: first digit dropped, a 0 added at the end.` },
  MultiNumberSim: { usual: 0.00011, limit: 0.00055, say: (s, n) => `${s} of rows (${n}) belong to SIMs that were added to several numbers on this day.` },
  MalformedImei: { usual: 0.00028, limit: 0.00139, say: (s, n) => `${s} of rows (${n}) carry an IMEI that is neither 14 digits nor 000000.` },
  UnknownDevice: { usual: 0.00005, limit: 0.00024, say: (s, n) => `${s} of rows (${n}) carry the IMEI 000000: the network did not know the handset.` },
}
const percent = (n: number) => `${(n * 100).toFixed(n < 0.01 ? 3 : 2)}%`
export const days: FeedQualityDay[] = DELIVERED.map((date) => {
  const rows = rowsOn(date)
  const many = date >= '2026-07-27'
  const share: Record<FeedQualityCheck, number> = {
    ShiftedImei: date === DOUBLED || date === SHIFTED ? 0.2447 : 0.00089 * (0.9 + chance(`s${date}`) * 0.2),
    MultiNumberSim: many ? 0.005 + chance(`m${date}`) * 0.009 : chance(`m${date}`) > 0.93 ? 0.0007 : 0.0001,
    MalformedImei: date === '2026-05-02' ? 0.0019 : 0.0003 + chance(`f${date}`) * 0.0002,
    UnknownDevice: date < '2026-02-26' ? 0.12 * (1 - DELIVERED.indexOf(date) / 34) : 0.00004,
  }
  const findings = (Object.keys(share) as FeedQualityCheck[]).map((check) => {
    const { usual, limit, say } = THRESHOLDS[check]
    const flagged = share[check] > limit
    const n = Math.round(rows * share[check]).toLocaleString('en-US')
    const against = `Ordinary days are around ${percent(usual)} (median of 172 reference days); this is ${flagged ? `over the limit of ${percent(limit)}` : 'within the ordinary range'}.`
    return { check, rate: share[check], threshold: limit, referenceMedian: usual, flagged, explanation: `${say(percent(share[check]), n)} ${against}` }
  })
  const unusual = measures.flatMap(({ measure, days: list }) => {
    const d = list.find((x) => x.date === date)
    return d?.flagged ? [{ measure, value: d.value, usual: d.usual! }] : []
  })
  return {
    date, rows, sims: Math.round(rows * 0.88), unknownDeviceRows: Math.round(rows * share.UnknownDevice), malformedImeiRows: Math.round(rows * share.MalformedImei),
    unknownTacRows: around(`t${date}`, 21_000, 0.2), shiftedImeiRows: Math.round(rows * share.ShiftedImei), multiNumberSims: Math.round(rows * share.MultiNumberSim * 0.24),
    multiNumberSimRows: Math.round(rows * share.MultiNumberSim), flagged: findings.some((f) => f.flagged) || (!today && unusual.length > 0), findings,
    ...(today ? {} : { unusual }),
  }
})
/** A flagged day with the case somebody opened about it (IM-20). */
const withCases = (d: FeedQualityDay): FeedQualityDay => ({
  ...d, findings: d.findings.map((f) => ({ ...f, case: f.flagged ? hooks.defectCase(f.check, d.date) : null })), unusual: d.unusual?.map((u) => ({ ...u, case: hooks.defectCase(u.measure, d.date) })),
})
on('GET /quality/days', () => ({ reference: { from: '2026-01-26', to: '2026-07-26', days: 172, multiplier: 5, minimumRate: 0.0001 }, days: today ? days : days.map(withCases) }))
// Every category with its share in the runs kept, and one that is new: bindings held beyond one for each SIM (IM-21).
const held = shapes.signals.bases.find((b) => b.code === 'active')!
const leftover = {
  code: 'leftover', group: 'identifiers', label: 'Leftovers', meaning: '', base: 'active', bindings: held.bindings - held.sims, numbers: Math.round(held.numbers * 0.31), sims: Math.round(held.sims * 0.3), imeis: Math.round(held.imeis * 0.36), periods: 0,
  share: (held.bindings - held.sims) / held.bindings,
}
/** Each in its own way: leftovers and shifted IMEIs grow with every file, what is left of the dump shrinks, the others hardly move. */
const SLOPE: Record<string, number> = { leftover: 0.05, shifted_imei: 0.012, missing_imei: -0.02, untouched_since_dump: -0.05, unknown_tac: -0.03, redundant_add: 0.02 }
const trend = (code: string, share: number) => DELIVERED.slice(-30).map((asOf, i, all) => {
  const slope = SLOPE[code] ?? 0
  return { asOf, share: i === all.length - 1 ? share : share * (1 - slope * (1 - i / all.length) + (chance(code + asOf) - 0.5) * 0.006) }
})
on('GET /quality/signals', ({ empty }) => ({
  available: true, reason: null, runId: 1, asOf: NEWEST, publishedAt: ago(1200), ...shapes.signals,
  ...(today ? {} : { categories: [...shapes.signals.categories, leftover].map((c) => ({ ...c, ...(c.share !== null && !empty ? { trend: trend(c.code, c.share) } : {}) })) }),
}))
export const flaggedFor = (check: FeedQualityCheck, from: string) =>
  days.filter((d) => d.date >= from && d.findings.some((f) => f.check === check && f.flagged)).map((d) => d.date)
