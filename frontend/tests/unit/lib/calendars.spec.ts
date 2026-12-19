import { describe, expect, it } from 'vitest'
import { addDays, gregorian, monthGrid, persian, readClock, shiftMonth, writeClock } from '@/lib/calendars'

for (const [label, calendar, start, leaps] of [
  ['en', gregorian, 2021, [2024, 2028]],
  ['fa', persian, 1400, [1403, 1408]],
] as const) {
  describe(label, () => {
    it('agrees with the civil leap years and both edges of all 132 months', () => {
      let count = 0
      for (let year: number = start; year <= start + 10; year++) {
        const leap = leaps.some(v => v === year)
        const lengths = label === 'en'
          ? [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
          : [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, leap ? 30 : 29]
        for (const [i, length] of lengths.entries()) {
          const month = i + 1
          const iso = (day: number) => calendar.iso({ year, month, day })
          const grid = monthGrid(calendar, iso(1)!)
          expect(calendar.length(year, month)).toBe(length)
          expect(iso(0)).toBeNull()
          expect(iso(length + 1)).toBeNull()
          expect(grid).toHaveLength(6)
          expect(grid.every(week => week.length === 7)).toBe(true)
          const days = grid.flat().filter(Boolean)
          expect(days).toHaveLength(length)
          expect(days[0]).toBe(iso(1))
          expect(days.at(-1)).toBe(iso(length))
          expect(shiftMonth(calendar, iso(1)!, 1)).toBe(addDays(iso(length)!, 1))
          for (const day of days) {
            for (const other of [gregorian, persian]) {
              expect(other.iso(other.parts(day!))).toBe(day)
              expect(other.parse(other.write(day!))).toBe(day)
            }
            count++
          }
        }
      }
      expect(count).toBe(4017)
    })

    it('aligns the weekday names, column index and first day of the week', () => {
      const first = label === 'en' ? '2026-10-05' : '2026-10-03'
      expect(calendar.weekdays[0]!.letter).toBe(label === 'en' ? 'Mo' : 'ش')
      for (let i = 0; i < 7; i++) {
        const date = addDays(first, i)
        expect(calendar.weekday(date)).toBe(i)
        expect(calendar.say(date)).toContain(calendar.weekdays[i]!.name)
      }
    })

    it('writes one month and one year across a short period', () => {
      const span = calendar.span('2026-12-01', '2026-12-13')
      expect(span.replace(/\s/g, '')).toBe(label === 'en' ? 'Dec1–13,2026' : '۱۰تا۲۲آذر۱۴۰۵')
      expect(writeClock(calendar, '04:50')).toBe(label === 'en' ? '04:50' : '۰۴:۵۰')
      expect(readClock(writeClock(calendar, '04:50'))).toBe('04:50')
    })
  })
}

it('reads English month names without silently changing impossible dates', () => {
  for (const typed of ['13 Dec 2026', 'December 13, 2026', '20261213', '۲۰۲۶-۱۲-۱۳']) {
    expect(gregorian.parse(typed)).toBe('2026-12-13')
  }
  expect(gregorian.parse('2026-02-29')).toBeNull()
  expect(gregorian.parse('31 Jun 2026')).toBeNull()
  expect(shiftMonth(gregorian, '2024-02-29', 12)).toBe('2025-02-28')
  expect(readClock('۹')).toBe('09:00')
  expect(readClock('1830')).toBe('18:30')
  expect(readClock('۱۸.۳۰')).toBe('18:30')
  expect(readClock('۲۴:۰۰')).toBeNull()
  expect(readClock('12:60')).toBeNull()
})
