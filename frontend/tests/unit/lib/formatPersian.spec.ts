import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { i18n } from '@/i18n'
import {
  axisDay,
  formatDate,
  formatDateBoth,
  formatDateRange,
  formatDateTime,
  formatDateTimeBoth,
  formatDayMonth,
  formatDayRun,
  formatFull,
  formatImei,
  formatMonth,
  formatMsisdn,
  formatPercent,
  formatSequence,
  formatSequenceBoth,
  formatTimeLeft,
  formatYear,
  gregorianOf,
  gregorianTitle,
  monthStarts,
  plainDay,
  plainRange,
} from '@/lib/format'

/*
  The owner's rules for Persian, 2026-12-02 (docs/architecture/22-internationalization.md): Jalali dates with
  the Gregorian date on hover, Persian digits for quantities, percentages and dates - and Latin digits for
  identifiers, which are copied into other systems and must not change form. English is untouched.
*/

afterEach(() => {
  i18n.global.locale.value = 'en'
})

/** Text as it reads, without the marks that only isolate its direction. */
const plain = (text: string) => text.replace(/[⁦-⁩]/g, '')

/** A moment given by the reader's own clock, as the API writes it: one hour into a day, and one hour before its end. */
const oneInTheMorning = new Date(2026, 2, 1, 1, 0).toISOString()
const elevenAtNight = new Date(2026, 2, 1, 23, 0).toISOString()

describe('in Persian', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fa'
  })

  it('writes a business date in the Jalali calendar, in Persian digits', () => {
    expect(formatDate('2026-02-28')).toBe('۹ اسفند ۱۴۰۴')
    expect(formatDayMonth('2026-02-28')).toBe('۹ اسفند')
  })

  it('writes the window between two days as Persian does, the month and the year said once when they are one', () => {
    expect(plain(formatDateRange('2026-02-03', '2026-02-09'))).toBe('۱۴ تا ۲۰ بهمن ۱۴۰۴')
    expect(plain(formatDateRange('2026-02-03', '2026-02-28'))).toBe('۱۴ بهمن تا ۹ اسفند ۱۴۰۴')
    // A Jalali year turns in March: these are two, though the Gregorian year is one.
    expect(plain(formatDateRange('2026-03-19', '2026-03-22'))).toBe('۲۸ اسفند ۱۴۰۴ تا ۲ فروردین ۱۴۰۵')
  })

  it('writes days in a row with the month said once when it is one Jalali month', () => {
    expect(formatDayRun('2026-05-08', '2026-05-10')).toBe('۱۸ تا ۲۰ اردیبهشت')
    // One Gregorian month, two Jalali ones: Khordad begins on 22 May 2026.
    expect(formatDayRun('2026-05-20', '2026-05-23')).toBe('۳۰ اردیبهشت تا ۲ خرداد')
    // Two Gregorian months, one Jalali one.
    expect(formatDayRun('2026-04-30', '2026-05-02')).toBe('۱۰ تا ۱۲ اردیبهشت')
    expect(formatDayRun('2026-05-08', '2026-05-08')).toBe('۱۸ اردیبهشت')
  })

  it('names the Jalali year a day falls in', () => {
    expect(formatYear('2026-03-20')).toBe('۱۴۰۴')
    expect(formatYear('2026-03-21')).toBe('۱۴۰۵')
  })

  it('names a counted month as the Gregorian month it is', () => {
    // February 2026 is 19 days of Bahman and 9 of Esfand: what is counted by it is not Bahman's.
    expect(formatMonth('2026-02-01')).toBe('فوریهٔ ۲۰۲۶')
  })

  it('writes quantities and percentages in Persian digits and separators', () => {
    expect(formatFull(1234567)).toBe('۱٬۲۳۴٬۵۶۷')
    expect(formatPercent(12.34)).toBe('۱۲٫۳٪')
    expect(formatPercent(0.01)).toBe('<۰٫۱٪')
    expect(formatTimeLeft(4 * 60_000)).toBe('حدود ۴ دقیقه مانده')
  })

  it('rounds a percentage as English does, so a share reads the same in both languages', () => {
    // The API's shares have two decimals; one in ten ends in 5. Intl rounded 88.55 up and toFixed down, so the same
    // share was 88.5% in English and ۸۸٫۶٪ in Persian. Rounded once, the same way, Persian only changes the digits.
    const shares = [88.55, 1.45, 0.15, 12.25, 7.59, 99.685]
    const english = shares.map((share) => {
      i18n.global.locale.value = 'en'
      return formatPercent(share)
    })
    i18n.global.locale.value = 'fa'
    const persian = shares.map((share) => formatPercent(share))
    expect(english).toEqual(['88.5%', '1.4%', '0.1%', '12.3%', '7.6%', '99.7%'])
    expect(persian).toEqual(['۸۸٫۵٪', '۱٫۴٪', '۰٫۱٪', '۱۲٫۳٪', '۷٫۶٪', '۹۹٫۷٪'])
  })

  it('leaves identifiers in Latin digits', () => {
    expect(formatImei('35123456789012')).toBe('35123456 789012')
    expect(formatMsisdn('9121234567')).toBe('0912 123 4567')
    expect(formatSequence(216, null)).toBe('#216')
    expect(formatSequenceBoth(216, null)).toBe('#216')
  })

  it('keeps the Gregorian date one hover away, named as such', () => {
    expect(gregorianTitle('2026-02-28')).toBe('میلادی: ⁨2026-02-28⁩')
    expect(gregorianOf('2026-02-03', { to: '2026-02-09' })).toBe('2026-02-03 – 2026-02-09')
    // The same day twice is that one day.
    expect(gregorianOf('2026-02-03', { to: '2026-02-03' })).toBe('2026-02-03')
    expect(gregorianTitle(null)).toBe('')
  })

  it('gives a moment its Gregorian day by the reader\'s clock, not by UTC\'s', () => {
    // 21:30 UTC is one in the morning of the next day in Tehran; its first ten characters name the day before.
    expect(gregorianOf(oneInTheMorning, { as: 'moment' })).toBe('2026-03-01 01:00')
    expect(gregorianOf(elevenAtNight, { as: 'moment' })).toBe('2026-03-01 23:00')
  })

  it('writes both calendars where nothing can be hovered', () => {
    expect(plain(formatDateBoth('2026-02-28'))).toBe('۹ اسفند ۱۴۰۴ (2026-02-28)')
    expect(plain(formatSequenceBoth(40, '2026-02-28'))).toBe('۹ اسفند (2026-02-28)')
    expect(plain(plainDay('2026-02-28'))).toBe('۹ اسفند ۱۴۰۴ (2026-02-28)')
    expect(plain(plainRange('2026-02-03', '2026-02-09'))).toBe('۱۴ تا ۲۰ بهمن ۱۴۰۴ (2026-02-03 – 2026-02-09)')
    expect(plain(formatDateTimeBoth(oneInTheMorning))).toBe(`${plain(formatDateTime(oneInTheMorning))} (2026-03-01 01:00)`)
    expect(formatDateBoth(null)).toBe('—')
  })

  it('isolates the Gregorian date, so its digits and dashes keep their order in a Persian sentence', () => {
    expect(formatDateBoth('2026-02-28')).toBe('⁨۹ اسفند ۱۴۰۴ (⁨2026-02-28⁩)⁩')
  })

  it('labels an axis as briefly as English does, and adds the Gregorian date in an export', () => {
    expect(axisDay('2026-02-28')).toBe('۱۴۰۴/۱۲/۰۹')
    expect(axisDay('2026-02-28', true)).toBe('۱۴۰۴/۱۲/۰۹\n2026-02-28')
  })

  it('marks the Jalali months under a scale of days, the year said at Nowruz', () => {
    expect(monthStarts('2026-02-03', '2026-05-01')).toEqual([
      { date: '2026-02-20', label: 'اسفند', yearStart: false },
      { date: '2026-03-21', label: 'فروردین ۱۴۰۵', yearStart: true },
      { date: '2026-04-21', label: 'اردیبهشت', yearStart: false },
    ])
  })
})

describe('in English', () => {
  it('writes dates and figures as before', () => {
    expect(formatDate('2026-02-28')).toBe('Feb 28, 2026')
    expect(formatMonth('2026-02-01')).toBe('Feb 2026')
    expect(formatDateRange('2026-02-03', '2026-02-09')).toBe('Feb 3, 2026 – Feb 9, 2026')
    expect(formatDayRun('2026-05-08', '2026-05-10')).toBe('May 8–10')
    expect(formatDayRun('2026-04-30', '2026-05-02')).toBe('Apr 30 – May 2')
    expect(formatYear('2026-03-20')).toBe('2026')
    expect(formatFull(1234567)).toBe('1,234,567')
    expect(formatPercent(12.34)).toBe('12.3%')
    expect(formatTimeLeft(4 * 60_000)).toBe('about 4 min left')
  })

  it('adds no Gregorian date to what already is one', () => {
    expect(gregorianOf('2026-02-28')).toBe('')
    expect(gregorianTitle('2026-02-28')).toBe('')
    expect(formatDateBoth('2026-02-28')).toBe('Feb 28, 2026')
    expect(formatDateTimeBoth(oneInTheMorning)).toBe(formatDateTime(oneInTheMorning))
    expect(formatSequenceBoth(40, '2026-02-28')).toBe('Feb 28')
    expect(plainDay('2026-02-28')).toBe('Feb 28, 2026')
    expect(plainRange('2026-02-03', '2026-02-09')).toBe('Feb 3, 2026 – Feb 9, 2026')
    expect(axisDay('2026-02-28')).toBe('Feb 28, 2026')
    expect(axisDay('2026-02-28', true)).toBe('Feb 28, 2026')
  })

  it('marks the Gregorian months under a scale of days, the year said in January', () => {
    expect(monthStarts('2025-12-10', '2026-02-03')).toEqual([
      { date: '2026-01-01', label: 'Jan 2026', yearStart: true },
      { date: '2026-02-01', label: 'Feb', yearStart: false },
    ])
  })

  it('marks no month at the start of the scale, where it would name a day the scale does not have', () => {
    expect(monthStarts('2026-02-01', '2026-02-20')).toEqual([])
  })
})
