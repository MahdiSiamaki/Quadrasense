import { describe, expect, it } from 'vitest'
import { asPeriod, selectionOf } from '@/features/monitoring/useArchivePeriod'
import { recent, resolveRange } from '@/features/monitoring/archive'
import { calendarOf, readClock, writeClock } from '@/lib/calendars'

describe.each(['en', 'fa'])('archive period %s', lang => {
  const calendar = calendarOf(lang)
  it('keeps elapsed time and the current-run filter when a preset spans a clock change', () => {
    const now = Date.parse('2026-03-29T04:30:00Z')
    for (const minutes of [5, 15, 30, 60, 360, 1440, 10080, 43200, 129600, -1]) {
      const period = { ...recent(minutes), currentOnly: true }
      const display = selectionOf(period, now)
      const first = new Date(resolveRange(period, now).from)
      expect(display.start).toBe([first.getHours(), first.getMinutes()].map(x => String(x).padStart(2, '0')).join(':'))
      expect(asPeriod(display, true)).toEqual(period)
      expect(asPeriod(display, false)?.currentOnly).toBe(false)
    }
  })

  it('round-trips the inclusive minute at both clock changes in the local time zone', () => {
    for (const day of ['2026-03-29', '2026-10-25']) {
      const from = calendar.parse(calendar.write(day))!
      const start = readClock(writeClock(calendar, '00:00'))!
      const end = readClock(writeClock(calendar, '23:59'))!
      const selection = { preset: '', from, to: from, start, end }
      const period = asPeriod(selection, true)!
      const next = new Date(day + 'T00:00')
      next.setDate(next.getDate() + 1)
      expect(period.from).toBe(new Date(day + 'T00:00').toISOString())
      expect(period.to).toBe(next.toISOString())
      expect(selectionOf(period)).toEqual(selection)
    }
  })
})
