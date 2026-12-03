import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dayInWords,
  fromJalali,
  monthLength,
  monthNames,
  monthWeeks,
  parseDay,
  persianNumber,
  toJalali,
  today,
  weekdayOf,
  weekdays,
  writeDay,
} from '@/lib/jalali'

/*
  The Jalali calendar a date is typed in. The dates below are known from outside the program - a Nowruz, a day of
  history, the official list of leap years - because a calendar checked only against itself agrees with its own faults.
*/

describe('the Jalali calendar', () => {
  it('knows dates known from elsewhere', () => {
    const known: Array<[string, number, number, number]> = [
      ['1979-02-11', 1357, 11, 22],
      ['1979-04-01', 1358, 1, 12],
      ['2020-03-20', 1399, 1, 1],
      ['2021-03-20', 1399, 12, 30],
      ['2021-03-21', 1400, 1, 1],
      ['2024-03-20', 1403, 1, 1],
      ['2025-03-20', 1403, 12, 30],
      ['2025-03-21', 1404, 1, 1],
      ['2026-03-20', 1404, 12, 29],
      ['2026-03-21', 1405, 1, 1],
    ]
    for (const [iso, year, month, day] of known) {
      expect(toJalali(iso)).toEqual({ year, month, day })
      expect(fromJalali({ year, month, day })).toBe(iso)
    }
  })

  it('has the official leap years', () => {
    const leap = Array.from({ length: 40 }, (_, i) => 1370 + i).filter((year) => monthLength(year, 12) === 30)
    expect(leap).toEqual([1370, 1375, 1379, 1383, 1387, 1391, 1395, 1399, 1403, 1408])
  })

  it('takes every day of eleven years there and back', () => {
    let day = '2019-12-25'
    for (let i = 0; i < 4100; i++, day = addDays(day, 1)) {
      const jalali = toJalali(day)
      expect(fromJalali(jalali)).toBe(day)
      expect(jalali.day).toBeLessThanOrEqual(monthLength(jalali.year, jalali.month))
    }
  })

  it('has no date that does not exist', () => {
    expect(fromJalali({ year: 1405, month: 7, day: 31 })).toBeNull()
    expect(fromJalali({ year: 1404, month: 12, day: 30 })).toBeNull()
    expect(fromJalali({ year: 1405, month: 13, day: 1 })).toBeNull()
    expect(fromJalali({ year: 1405, month: 0, day: 1 })).toBeNull()
    expect(fromJalali({ year: 1405, month: 1, day: 0 })).toBeNull()
  })

  it('moves by months, over the year and into a shorter month', () => {
    // 31 Shahrivar 1405, and 30 Mehr, the last day of the next month.
    expect(addMonths('2026-09-22', 1)).toBe('2026-10-22')
    // 15 Esfand 1404, and 15 Farvardin 1405.
    expect(addMonths('2026-03-06', 1)).toBe('2026-04-04')
    expect(addMonths('2026-04-04', -1)).toBe('2026-03-06')
    // 30 Esfand 1403, and 29 Esfand 1404, which has no thirtieth.
    expect(addMonths('2025-03-20', 12)).toBe('2026-03-20')
    expect(addMonths('2026-10-06', 0)).toBe('2026-10-06')
  })

  it('starts the week on Saturday', () => {
    expect(weekdayOf('2026-09-26')).toBe(0)
    expect(weekdayOf('2026-10-02')).toBe(6)
    expect(weekdays().map((day) => day.name)).toEqual(['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'])
    expect(weekdays().map((day) => day.letter)).toEqual(['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'])
  })

  it('lays a month out in weeks', () => {
    // Mehr 1405: 1 Mehr is Wednesday 23 September 2026, 30 Mehr Thursday 22 October.
    const weeks = monthWeeks(1405, 7)
    expect(weeks.map((week) => week.length)).toEqual([7, 7, 7, 7, 7])
    expect(weeks[0]).toEqual([null, null, null, null, '2026-09-23', '2026-09-24', '2026-09-25'])
    expect(weeks[4]).toEqual(['2026-10-17', '2026-10-18', '2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', null])
    expect(weeks.flat().filter(Boolean)).toHaveLength(30)
  })

  it('names the months and the days', () => {
    expect(monthNames()).toEqual(['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'])
    expect(dayInWords('2026-10-06')).toBe('سه‌شنبه ۱۴ مهر ۱۴۰۵')
    expect(persianNumber(1405)).toBe('۱۴۰۵')
  })

  it('knows today by the reader\'s own clock', () => {
    expect(today(new Date(2026, 9, 6, 0, 30))).toBe('2026-10-06')
    expect(today(new Date(2026, 9, 6, 23, 30))).toBe('2026-10-06')
  })
})

describe('a typed date', () => {
  it('is written as it is typed', () => {
    expect(writeDay('2026-10-06')).toBe('۱۴۰۵/۰۷/۱۴')
    expect(parseDay(writeDay('2026-10-06'))).toBe('2026-10-06')
  })

  it.each(['۱۴۰۵/۰۷/۱۴', '1405/07/14', '1405/7/14', '1405-07-14', '1405.7.14', '1405 7 14', '١٤٠٥/٠٧/١٤', '14050714', ' ۱۴۰۵ / ۰۷ / ۱۴ ', '\u2068۱۴۰۵/۰۷/۱۴\u2069'])(
    'is read from %s',
    (text) => {
      expect(parseDay(text)).toBe('2026-10-06')
    },
  )

  it('is read as Gregorian when its year is', () => {
    expect(parseDay('2026-10-06')).toBe('2026-10-06')
    expect(parseDay('2026/10/6')).toBe('2026-10-06')
    expect(parseDay('۲۰۲۶/۱۰/۰۶')).toBe('2026-10-06')
    expect(parseDay('20261006')).toBe('2026-10-06')
  })

  it.each(['', '   ', '1405', '1405/07', '140/07/14', '05/07/14', '1405/13/01', '1405/07/31', '1404/12/30', '1045/07/14', '1800-01-01', '2026-02-31', '2026-13-01', '1405071', '1405//07', '14 مهر 1405', '6/10/2026'])(
    'is not read from "%s"',
    (text) => {
      expect(parseDay(text)).toBeNull()
    },
  )
})
