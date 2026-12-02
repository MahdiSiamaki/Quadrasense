import { formatSequence, formatSequenceBoth } from '@/lib/format'

/** One delivery on a planning trend: what the axis calls it, what the tooltip does, and each class's value. */
export interface TrendPoint {
  label: string
  heading: string
  values: Record<string, number>
}

/** A delivery with no values yet. */
export function trendPoint(sequence: number, date: string | null): TrendPoint {
  return { label: formatSequence(sequence, date), heading: formatSequenceBoth(sequence, date), values: {} }
}
