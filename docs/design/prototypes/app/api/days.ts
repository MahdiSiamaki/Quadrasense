/** The page as it is today, built from `main`: the server then behaves as today's does. */
export const today = import.meta.env['VITE_PROTOTYPE_LOOK'] === 'today'

/** The prototype's calendar: daily files from 26 January to 30 November 2026, less the days that never came. */
export const FIRST = '2026-01-26'
export const NEWEST = '2026-11-30'
/** The next file, which the gate holds (NF-20), and the two behind it. */
export const HELD = '2026-12-01'

export const MISSING = [
  '2026-05-08', '2026-05-09', '2026-05-11', '2026-05-12', '2026-05-13', '2026-05-17', '2026-05-18',
  '2026-07-04', '2026-07-05', '2026-07-08', '2026-08-16',
]

const DAY = 86_400_000
export const shift = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY).toISOString().slice(0, 10)
export const between = (from: string, to: string) => {
  const days: string[] = []
  for (let day = from; day <= to; day = shift(day, 1)) days.push(day)
  return days
}
export const apart = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
/** Every delivered day, oldest first. */
export const DELIVERED = between(FIRST, NEWEST).filter((day) => !MISSING.includes(day))

/** A moment so many minutes before now, so "2 hours ago" stays true whenever the page is opened. */
export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

/** The same made-up number for the same words, from 0 up to 1. */
export function chance(words: string): number {
  let hash = 2166136261
  for (let i = 0; i < words.length; i++) hash = Math.imul(hash ^ words.charCodeAt(i), 16777619)
  hash ^= hash >>> 13
  hash = Math.imul(hash, 0x5bd1e995)
  return ((hash ^ (hash >>> 15)) >>> 0) / 4294967296
}
/** `base`, give or take `spread` of it. */
export const around = (words: string, base: number, spread: number) => Math.round(base * (1 + (chance(words) * 2 - 1) * spread))
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}
