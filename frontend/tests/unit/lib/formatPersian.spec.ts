import { afterEach, describe, expect, it } from 'vitest'
import { i18n } from '@/i18n'
import {
  formatDate,
  formatFull,
  formatImei,
  formatMonth,
  formatMsisdn,
  formatPercent,
  formatSequence,
  formatTimeLeft,
  gregorianTitle,
} from '@/lib/format'

/*
  The owner's rules for Persian, 2026-12-02 (docs/architecture/22-internationalization.md): Jalali dates with
  the Gregorian date on hover, Persian digits for quantities, percentages and dates - and Latin digits for
  identifiers, which are copied into other systems and must not change form. English is untouched.
*/

afterEach(() => {
  i18n.global.locale.value = 'en'
})

describe('figures and dates in Persian', () => {
  it('writes a business date in the Jalali calendar, in Persian digits', () => {
    i18n.global.locale.value = 'fa'
    expect(formatDate('2026-02-28')).toBe('۹ اسفند ۱۴۰۴')
  })

  it('writes a month with the month first, as Persian writes it', () => {
    i18n.global.locale.value = 'fa'
    expect(formatMonth('2026-02-01')).toBe('بهمن ۱۴۰۴')
  })

  it('keeps the Gregorian date one hover away, and only in Persian', () => {
    i18n.global.locale.value = 'fa'
    expect(gregorianTitle('2026-02-28')).toBe('میلادی: ⁨2026-02-28⁩')
    i18n.global.locale.value = 'en'
    expect(gregorianTitle('2026-02-28')).toBe('')
  })

  it('writes quantities and percentages in Persian digits and separators', () => {
    i18n.global.locale.value = 'fa'
    expect(formatFull(1234567)).toBe('۱٬۲۳۴٬۵۶۷')
    expect(formatPercent(12.34)).toBe('۱۲٫۳٪')
    expect(formatPercent(0.01)).toBe('<۰٫۱٪')
    expect(formatTimeLeft(4 * 60_000)).toBe('حدود ۴ دقیقه مانده')
  })

  it('leaves identifiers in Latin digits', () => {
    i18n.global.locale.value = 'fa'
    expect(formatImei('35123456789012')).toBe('35123456 789012')
    expect(formatMsisdn('9140257910')).toBe('0914 025 7910')
    expect(formatSequence(216, null)).toBe('#216')
  })

  it('changes nothing in English', () => {
    expect(formatDate('2026-02-28')).toBe('Feb 28, 2026')
    expect(formatFull(1234567)).toBe('1,234,567')
    expect(formatPercent(12.34)).toBe('12.3%')
    expect(formatTimeLeft(4 * 60_000)).toBe('about 4 min left')
  })
})
