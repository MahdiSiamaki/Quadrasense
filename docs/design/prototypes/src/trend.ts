import { trendPoint, type TrendPoint } from '@/features/planning/trend'

/**
 * Fault F10: the deliveries of a planning trend whose counting method changed on the way. Every figure is made up; the
 * shape is the one seen on the server: by one method the largest class fell, and the new method then counted it higher.
 *
 * `older` and `newer` are what each method counted. The delivery of the change has both.
 */
export interface Counted {
  date: string
  sequence: number
  older?: number[]
  newer?: number[]
}
export const CHANGED = '2026-11-12'

const delivery = (date: string, older?: number[], newer?: number[]): Counted => ({ date, sequence: 247 - (12 - Number(date.slice(5, 7))), older, newer })
/** Each row: an eSIM-capable handset, none, not stated. */
export const ESIM: Counted[] = [
  delivery('2026-05-12', [4_610_400, 42_120_300, 11_640_200]),
  delivery('2026-06-12', [4_780_900, 43_310_800, 11_480_700]),
  delivery('2026-07-12', [4_960_200, 44_180_500, 11_610_900]),
  delivery('2026-08-12', [5_210_800, 44_640_200, 11_820_300]),
  delivery('2026-09-12', [5_390_500, 45_120_900, 11_890_600]),
  delivery('2026-10-12', [5_520_300, 44_880_400, 11_850_100]),
  delivery(CHANGED, [5_640_700, 44_010_700, 11_770_400], [5_640_700, 47_730_600, 8_110_500]),
  delivery('2026-12-12', undefined, [5_803_500, 48_412_700, 8_170_100]),
]
/** Each row: LTE or 5G, LTE-M or NB-IoT only, 2G or 3G only, not assessable. */
export const SUNSET: Counted[] = [
  delivery('2026-05-12', [50_160_800, 11_300, 8_153_600, 45_200]),
  delivery('2026-06-12', [51_410_300, 11_500, 8_104_700, 45_900]),
  delivery('2026-07-12', [52_420_900, 11_600, 8_272_400, 46_700]),
  delivery('2026-08-12', [53_390_700, 11_800, 8_221_300, 47_500]),
  delivery('2026-09-12', [54_240_300, 11_900, 8_101_900, 47_900]),
  delivery('2026-10-12', [54_180_600, 12_000, 8_009_900, 48_300]),
  delivery(CHANGED, [53_420_500, 12_100, 7_940_200, 49_000], [53_420_500, 12_100, 8_006_800, 42_400]),
  delivery('2026-12-12', undefined, [54_210_400, 12_400, 8_120_300, 43_200]),
]

/** A delivery on the chart: its names, and its figures by each method that counted it. */
export interface RulePoint extends TrendPoint {
  older?: Record<string, number>
  newer?: Record<string, number>
}
const named = (keys: string[], values?: number[]) => values && Object.fromEntries(keys.map((key, i) => [key, values[i]!]))

/** `values` is what the product's chart draws today: the newest run of each delivery, whatever method it followed. */
export const points = (rows: Counted[], keys: string[]): RulePoint[] =>
  rows.map((row) => ({
    ...trendPoint(row.sequence, row.date),
    values: named(keys, row.newer ?? row.older)!,
    older: named(keys, row.older),
    newer: named(keys, row.newer),
  }))

/** The chart beside it, in bindings: a point for every day, by the model and not by the number. */
export function daily(keys: string[], to: string, from: Array<[number, number]>): TrendPoint[] {
  const days: TrendPoint[] = []
  const last = Date.parse(`${to}T00:00:00Z`)
  for (let at = Date.parse('2026-05-12T00:00:00Z'), i = 0; at <= last; at += 86_400_000, i++) {
    const values = Object.fromEntries(keys.map((key, k) => [key, Math.round(from[k]![0] + (from[k]![1] - from[k]![0]) * (i / 214) + from[k]![0] * 0.004 * Math.sin(i / 11 + k))]))
    days.push({ ...trendPoint(33 + i, new Date(at).toISOString().slice(0, 10)), values })
  }
  return days
}
