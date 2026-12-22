import type { PlanningTrendPoint } from '@/api/planning'
import { formatSequence, formatSequenceBoth } from '@/lib/format'

/** One delivery on a planning trend: what the axis calls it, what the tooltip does, and each class's value. */
export interface TrendPoint {
  label: string
  heading: string
  date: string | null
  values: Record<string, number>
}

/** A delivery with no values yet. */
export function trendPoint(sequence: number, date: string | null): TrendPoint {
  return { label: formatSequence(sequence, date), heading: formatSequenceBoth(sequence, date), date, values: {} }
}

export interface TrendClass {
  key: string
  label: string
  color: string
}

type Counts = Record<string, number>

interface Delivery {
  label: string
  heading: string
  date: string | null
  counts: Map<number, Counts>
}

/** The model and satellite charts have a single series per class, independent of how numbers were counted. */
function deliveries(points: TrendPoint[] | PlanningTrendPoint[]) {
  const bySequence = new Map<number, Delivery>()
  const rows: Delivery[] = []
  for (const point of points) {
    if ('values' in point) {
      rows.push({ label: point.label, heading: point.heading, date: point.date, counts: new Map([[0, point.values]]) })
      continue
    }

    const { asOfSequence: sequence, asOfDate: date, method } = point
    let delivery = bySequence.get(sequence)
    if (!delivery) {
      delivery = { label: formatSequence(sequence, date), heading: formatSequenceBoth(sequence, date), date, counts: new Map() }
      bySequence.set(sequence, delivery)
      rows.push(delivery)
    }
    const counts = delivery.counts.get(method) ?? {}
    counts[point.class] = point.numbers
    delivery.counts.set(method, counts)
  }
  return rows
}

/** Compare the same delivery twice. A difference between successive dates also includes network changes. */
function largestRise(older: Counts, newer: Counts, classes: TrendClass[]) {
  let rise: { count: number; label: string } | undefined
  for (const { key, label } of classes) {
    const count = (newer[key] ?? 0) - (older[key] ?? 0)
    if (!rise || count > rise.count) rise = { count, label }
  }
  return rise
}

export function planningTrend(points: TrendPoint[] | PlanningTrendPoint[], classes: TrendClass[]) {
  const rows = deliveries(points)
  const methods = [...new Set(rows.flatMap((row) => [...row.counts.keys()]))].sort((a, b) => b - a)
  const changes = methods.slice(0, -1).map((method, i) => {
    const index = rows.findIndex((row) => row.counts.has(method))
    const row = rows[index]!
    const older = row.counts.get(methods[i + 1]!)
    const rise = older && largestRise(older, row.counts.get(method)!, classes)
    return { index, date: row.date, rise }
  })

  // Newest first so the shared legend uses the solid symbol. Missing classes are zero,
  // but a missing method breaks the line rather than drawing a fall to zero.
  const lines = methods.flatMap((method) => classes.map((item) => ({
    ...item,
    older: method !== methods[0],
    data: rows.map(({ counts }) => {
      const values = counts.get(method)
      return values ? values[item.key] ?? 0 : null
    }),
  })))
  return { rows, methods, changes, lines }
}
