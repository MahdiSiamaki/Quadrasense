import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import DateText from '@/design-system/DateText.vue'
import DayRuns from '@/design-system/DayRuns.vue'
import { i18n } from '@/i18n'
import { formatDateTime, formatDateTimeBoth } from '@/lib/format'
import { provideReportMode } from '@/lib/report-mode'

/*
  A date with its Gregorian one a hover away in Persian (the owner, 2026-12-02; ADR-033), and beside it in an
  export, which nobody can hover.
*/

const now = new Date(2026, 2, 1, 10, 0)
/** Two hours before `now`. */
const twoHoursAgo = new Date(2026, 2, 1, 8, 0).toISOString()

beforeEach(() => {
  vi.useFakeTimers({ now })
})

afterEach(() => {
  vi.useRealTimers()
  i18n.global.locale.value = 'en'
})

const plain = (text: string | undefined) => text?.replace(/[⁦-⁩]/g, '')

const InReport = defineComponent({
  setup(_, { slots }) {
    provideReportMode({ pixelRatio: 2 })
    return () => slots.default?.()
  },
})

function dateText(props: InstanceType<typeof DateText>['$props']) {
  return mount(DateText, { props }).element as HTMLElement
}

function inReport(props: InstanceType<typeof DateText>['$props']) {
  return mount(InReport, { slots: { default: () => h(DateText, props) } }).element as HTMLElement
}

describe('a date in Persian', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fa'
  })

  it('is Jalali, with the Gregorian one as its title', () => {
    const element = dateText({ value: '2026-02-28' })
    expect(element.textContent).toBe('۹ اسفند ۱۴۰۴')
    expect(plain(element.title)).toBe('میلادی: 2026-02-28')
  })

  it('is a <time> whose machine date stays Gregorian, isolated from the words around it', () => {
    const element = dateText({ value: '2026-02-28' })
    expect(element.tagName).toBe('TIME')
    expect(element.getAttribute('datetime')).toBe('2026-02-28')
    expect(element.getAttribute('dir')).toBe('auto')
  })

  it('titles a moment with the reader\'s own Gregorian day and time', () => {
    const oneInTheMorning = new Date(2026, 2, 1, 1, 0).toISOString()
    const element = dateText({ value: oneInTheMorning, as: 'datetime' })
    expect(plain(element.title)).toBe('میلادی: 2026-03-01 01:00')
    expect(element.getAttribute('datetime')).toBe(oneInTheMorning)
  })

  it('titles a window with both its Gregorian days', () => {
    const element = dateText({ value: '2026-02-03', to: '2026-02-09' })
    expect(plain(element.textContent!)).toBe('۱۴ تا ۲۰ بهمن ۱۴۰۴')
    expect(plain(element.title)).toBe('میلادی: 2026-02-03 – 2026-02-09')
    // Two days are not one date for a machine to read.
    expect(element.tagName).toBe('SPAN')
  })

  it('says how long ago in Persian, with the moment in both calendars as its title', () => {
    const element = dateText({ value: twoHoursAgo, as: 'relative' })
    expect(element.textContent).toBe('۲ ساعت پیش')
    expect(element.title).toBe(formatDateTimeBoth(twoHoursAgo))
    expect(plain(element.title)).toContain('(2026-03-01 08:00)')
  })

  it('follows a change of language without being mounted again', async () => {
    i18n.global.locale.value = 'en'
    const wrapper = mount(DateText, { props: { value: '2026-02-28' } })
    expect(wrapper.text()).toBe('Feb 28, 2026')
    i18n.global.locale.value = 'fa'
    await nextTick()
    expect(wrapper.text()).toBe('۹ اسفند ۱۴۰۴')
    expect(wrapper.attributes('title')).toBeTruthy()
  })
})

describe('a date in English', () => {
  it('is the date alone: the Gregorian one needs no title', () => {
    const element = dateText({ value: '2026-02-28' })
    expect(element.textContent).toBe('Feb 28, 2026')
    expect(element.hasAttribute('title')).toBe(false)
  })

  it('leaves the year to what is around it when asked for the short one', () => {
    expect(dateText({ value: '2026-02-28', as: 'short' }).textContent).toBe('Feb 28')
    expect(dateText({ value: '2026-05-08', to: '2026-05-10', as: 'short' }).textContent).toBe('May 8–10')
  })

  it('is one day when a window starts and ends on it', () => {
    const element = dateText({ value: '2026-02-28', to: '2026-02-28' })
    expect(element.textContent).toBe('Feb 28, 2026')
    expect(element.tagName).toBe('TIME')
  })

  it('titles how long ago, and a time of day, with the whole moment', () => {
    const relative = dateText({ value: twoHoursAgo, as: 'relative' })
    expect(relative.textContent).toBe('2 hours ago')
    expect(relative.title).toBe(formatDateTime(twoHoursAgo))

    const time = dateText({ value: twoHoursAgo, as: 'time' })
    expect(time.textContent).toBe('08:00:00')
    expect(time.title).toBe(formatDateTime(twoHoursAgo))
  })

  it('says there is no date, in the page\'s words when it has some', () => {
    expect(dateText({ value: null }).textContent).toBe('—')
    expect(dateText({ value: undefined }).textContent).toBe('—')
    expect(dateText({ value: null, as: 'relative' }).textContent).toBe('never')
    expect(dateText({ value: null, empty: 'not yet' }).textContent).toBe('not yet')
    expect(dateText({ value: null }).hasAttribute('title')).toBe(false)
    expect(dateText({ value: null }).tagName).toBe('SPAN')
  })
})

describe('a date in an export', () => {
  it('writes both calendars in Persian, where nothing can be hovered', () => {
    i18n.global.locale.value = 'fa'
    const element = inReport({ value: '2026-02-28' })
    expect(plain(element.textContent!)).toBe('۹ اسفند ۱۴۰۴ (2026-02-28)')
    expect(element.hasAttribute('title')).toBe(false)
  })

  it('writes the moment instead of how long ago, which stops being true', () => {
    expect(inReport({ value: twoHoursAgo, as: 'relative' }).textContent).toBe(formatDateTime(twoHoursAgo))
    i18n.global.locale.value = 'fa'
    expect(inReport({ value: twoHoursAgo, as: 'relative' }).textContent).toBe(plain(formatDateTimeBoth(twoHoursAgo)))
  })

  it('never breaks the Gregorian date over two lines, nor lets the words around it turn it', () => {
    // A browser breaks a line after a hyphen: "(2026-" ended one and "10-01)" began the next.
    i18n.global.locale.value = 'fa'
    const day = inReport({ value: '2026-10-01' }).querySelector('bdi')!
    expect(day.textContent).toBe('2026-10-01')
    expect(day.className).toContain('whitespace-nowrap')
    const window = inReport({ value: '2026-02-03', to: '2026-02-09' }).querySelector('bdi')!
    expect(window.textContent).toBe('2026-02-03 – 2026-02-09')
  })

  it('is the date alone in English', () => {
    expect(inReport({ value: '2026-02-28' }).textContent).toBe('Feb 28, 2026')
  })
})

describe('days as the runs they form', () => {
  // The seven missing days a card once wrote as "May 8 - May 18", which reads as eleven.
  const missing = ['2026-05-08', '2026-05-09', '2026-05-10', '2026-05-13', '2026-05-16', '2026-05-17', '2026-05-18']
  const runs = (days: string[], limit?: number) => plain(mount(DayRuns, { props: { days, limit } }).text())

  it('writes each run, and the year once', () => {
    expect(runs(missing)).toBe('May 8–10, May 13, May 16–18, 2026')
  })

  it('writes them in Persian, with the Persian comma and the Jalali year', () => {
    i18n.global.locale.value = 'fa'
    expect(runs(missing)).toBe('۱۸ تا ۲۰ اردیبهشت، ۲۳ اردیبهشت، ۲۶ تا ۲۸ اردیبهشت، ۱۴۰۵')
  })

  it('gives each run its Gregorian days as a title in Persian', () => {
    i18n.global.locale.value = 'fa'
    const titles = mount(DayRuns, { props: { days: missing } }).findAll('[title]').map((run) => plain(run.attributes('title')))
    expect(titles).toEqual([
      'میلادی: 2026-05-08 – 2026-05-10',
      'میلادی: 2026-05-13',
      'میلادی: 2026-05-16 – 2026-05-18',
    ])
  })

  it('gives every date its own year when they are not of one year', () => {
    const days = ['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-05']
    expect(runs(days)).toBe('Dec 30, 2025 – Jan 1, 2026, Jan 5, 2026')
    // One Jalali year, though two Gregorian ones: it is said once.
    i18n.global.locale.value = 'fa'
    expect(runs(days)).toBe('۹ تا ۱۱ دی، ۱۵ دی، ۱۴۰۴')
  })

  it('writes no more runs than it is asked for', () => {
    expect(runs(missing, 2)).toBe('May 8–10, May 13, 2026')
  })
})
