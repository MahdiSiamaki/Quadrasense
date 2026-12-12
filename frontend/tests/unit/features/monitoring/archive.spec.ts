import { describe, expect, it } from 'vitest'
import { calendarRange, plotBuckets, recent, resolveRange } from '@/features/monitoring/archive'

describe('monitor archive windows', () => {
  it('includes the last minute of the requested calendar day, never the first minute of the next', () => {
    expect(calendarRange('2026-03-29', '00:00', '2026-03-29', '23:59')).toEqual({
      from: new Date(2026, 2, 29).toISOString(), to: new Date(2026, 2, 30).toISOString(),
    })
    expect(calendarRange('2026-03-29', '14:00', '2026-03-29', '13:59')).toBeNull()
    expect(calendarRange('', '14:00', '', '14:30')).toBeNull()
  })

  it('keeps a custom range fixed when refreshing and advances relative windows', () => {
    const day = recent(1440)
    const fixed = { minutes: 0, ...resolveRange(day, Date.UTC(2026, 11, 12)) }
    expect(resolveRange(fixed, Date.UTC(2026, 11, 13)).from).toBe('2026-12-11T00:00:00.000Z')
    expect(resolveRange(day, Date.UTC(2026, 11, 13)).from).toBe('2026-12-12T00:00:00.000Z')
  })

  it('distinguishes a real zero from a gap and preserves the peak of an interval', () => {
    const range = resolveRange(recent(1), Date.UTC(2026, 11, 12))
    const buckets = plotBuckets({ bucketSeconds: 15, points: [
      { at: range.from, min: 0, mean: 0, max: 0, count: 1 },
      { at: '2026-12-11T23:59:45Z', min: 1, mean: 50, max: 99, count: 2 },
    ] }, range)
    expect(buckets.map(b => b.mean)).toEqual([0, null, null, 50])
    expect(buckets.at(-1)?.max).toBe(99)
  })
})
