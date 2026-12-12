import { describe, expect, it } from 'vitest'
import { calendarRange, plotBuckets, recent, refreshes, resolveRange } from '@/features/monitoring/archive'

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

  it('refreshes a day or less by itself, and never a wider window, the whole archive or a custom range', () => {
    expect([5, 60, 1440].map(n => refreshes(recent(n)))).toEqual([true, true, true])
    expect([10080, 129600, -1, 0].map(n => refreshes(recent(n)))).toEqual([false, false, false, false])
  })

  it('distinguishes a real zero from a gap and preserves the peak of an interval', () => {
    const range = resolveRange(recent(1), Date.UTC(2026, 11, 12))
    const buckets = plotBuckets({ bucketSeconds: 15, points: [
      { at: range.from, min: 0, mean: 0, max: 0, count: 1 },
      { at: '2026-12-11T23:59:45Z', min: 1, mean: 50, max: 99, count: 2 },
    ] }, range)
    expect(buckets.map(b => b.mean)).toEqual([0, null, null, 50])
    expect(buckets.at(-1)?.extreme).toBe(99)
  })

  it('shows free space at its lowest, so a disk that nearly filled is not drawn at its emptiest', () => {
    const range = resolveRange(recent(1), Date.UTC(2026, 11, 12))
    const points = [{ at: range.from, min: 2, mean: 60, max: 90, count: 4 }]
    expect(plotBuckets({ bucketSeconds: 60, points }, range, true).map(b => b.extreme)).toEqual([2])
    expect(plotBuckets({ bucketSeconds: 60, points }, range).map(b => b.extreme)).toEqual([90])
  })
})
