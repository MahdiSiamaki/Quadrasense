/**
 * The Jalali calendar, for the field a date is typed or picked in (design-system/DateInput.vue).
 *
 * Read from Intl, as the dates on the pages are (lib/format.ts), so a date typed and the same date shown can never be
 * a day apart. The published formulas disagree on leap years - 1403 is leap by the official calendar, 1404 by the
 * 2820-year rule - and a formula of our own would be a second opinion.
 *
 * Days go in and out as the data has them, "2026-10-06", and are stepped in UTC, as in lib/calendar.ts.
 */

export interface JalaliDay {
  year: number
  /** 1, Farvardin, to 12, Esfand. */
  month: number
  day: number
}

const DAY_MS = 86_400_000
const JALALI = 'fa-IR-u-ca-persian'

const asNumbers = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const asWritten = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' })
const inWords = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
const monthInWords = new Intl.DateTimeFormat(JALALI, { month: 'long', timeZone: 'UTC' })
const weekdayInWords = new Intl.DateTimeFormat('fa-IR', { weekday: 'long', timeZone: 'UTC' })
const weekdayLetter = new Intl.DateTimeFormat('fa-IR', { weekday: 'narrow', timeZone: 'UTC' })
const ungrouped = new Intl.NumberFormat('fa-IR', { useGrouping: false })

/** The years a typed date may be in. Outside them it is a slip of the hand, 1045 for 1405. */
const JALALI_YEARS = { first: 1300, last: 1499 }
const GREGORIAN_YEARS = { first: 1900, last: 2099 }

function at(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`)
}

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number): string {
  return isoOf(at(iso).getTime() + days * DAY_MS)
}

/** Today where the reader is, which is the day they mean by it. */
export function today(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export function toJalali(iso: string): JalaliDay {
  const parts = asNumbers.formatToParts(at(iso))
  const number = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value)
  return { year: number('year'), month: number('month'), day: number('day') }
}

const newYears = new Map<number, string | null>()

/** 1 Farvardin, which falls between 19 and 22 March. */
function newYear(year: number): string | null {
  const known = newYears.get(year)
  if (known !== undefined) return known
  let found: string | null = null
  for (let day = 19; day <= 22 && !found; day++) {
    const iso = `${year + 621}-03-${day}`
    const jalali = toJalali(iso)
    if (jalali.year === year && jalali.month === 1 && jalali.day === 1) found = iso
  }
  newYears.set(year, found)
  return found
}

/** The day a Jalali date names, or null when there is no such date: 31 Mehr, 30 Esfand of a common year. */
export function fromJalali({ year, month, day }: JalaliDay): string | null {
  const first = newYear(year)
  if (!first || month < 1 || month > 12 || day < 1) return null
  // Six months of 31 days, then months of 30.
  const before = month <= 7 ? (month - 1) * 31 : 186 + (month - 7) * 30
  const iso = addDays(first, before + day - 1)
  const back = toJalali(iso)
  return back.year === year && back.month === month && back.day === day ? iso : null
}

export function monthLength(year: number, month: number): number {
  if (month <= 6) return 31
  if (month <= 11) return 30
  return fromJalali({ year, month, day: 30 }) ? 30 : 29
}

/** The same day some Jalali months on, or the month's last day where it has no such day. */
export function addMonths(iso: string, months: number): string {
  const { year, month, day } = toJalali(iso)
  const index = year * 12 + (month - 1) + months
  const target = { year: Math.floor(index / 12), month: (index % 12) + 1 }
  return fromJalali({ ...target, day: Math.min(day, monthLength(target.year, target.month)) }) ?? iso
}

/** 0 for Saturday, which a Persian week starts with, to 6 for Friday. */
export function weekdayOf(iso: string): number {
  return (at(iso).getUTCDay() + 1) % 7
}

/** A month as a calendar draws it: weeks of seven days, with nothing where the month has not begun or is over. */
export function monthWeeks(year: number, month: number): Array<Array<string | null>> {
  const first = fromJalali({ year, month, day: 1 })
  if (!first) return []
  const days: Array<string | null> = Array.from({ length: weekdayOf(first) }, () => null)
  for (let day = 0; day < monthLength(year, month); day++) days.push(addDays(first, day))
  while (days.length % 7) days.push(null)
  return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7))
}

/** Text as it was typed or pasted, its digits Latin and the marks that only steer its direction left out. */
export function plain(text: string): string {
  return text
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u061c\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
}

/**
 * The day that was typed, or null when it is not one. Year first, as «۱۴۰۵/۰۷/۱۴», "1405-7-14" or "14050714", in
 * Persian, Arabic or Latin digits.
 *
 * A Gregorian date is read as one: the files are named by theirs, and "2026-10-06" is what is copied out of a name.
 * The two cannot be confused, the years being six centuries apart.
 */
export function parseDay(text: string): string | null {
  const typed = plain(text)
  const match = /^(\d{4})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})$/.exec(typed) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(typed)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (year >= GREGORIAN_YEARS.first && year <= GREGORIAN_YEARS.last) {
    const two = (n: number) => String(n).padStart(2, '0')
    const ms = Date.UTC(year, month - 1, day)
    // 31 February would become 3 March.
    return isoOf(ms) === `${year}-${two(month)}-${two(day)}` ? isoOf(ms) : null
  }
  if (year < JALALI_YEARS.first || year > JALALI_YEARS.last) return null
  return fromJalali({ year, month, day })
}

/** «۱۴۰۵/۰۷/۱۴», as a date is typed. */
export function writeDay(iso: string): string {
  return asWritten.format(at(iso))
}

/** «سه‌شنبه ۱۴ مهر ۱۴۰۵». Put together here: Intl gives the weekday last, after a Latin comma. */
export function dayInWords(iso: string): string {
  return `${weekdayInWords.format(at(iso))} ${inWords.format(at(iso))}`
}

/** The months' names, Farvardin first. */
export function monthNames(): string[] {
  return Array.from({ length: 12 }, (_, month) => monthInWords.format(at(fromJalali({ year: 1405, month: month + 1, day: 1 })!)))
}

/** The week's days, Saturday first: their names, and the letter at the head of a calendar's column. */
export function weekdays(): Array<{ name: string; letter: string }> {
  // 4 Mehr 1405 is a Saturday.
  const saturday = fromJalali({ year: 1405, month: 7, day: 4 })!
  return Array.from({ length: 7 }, (_, day) => {
    const date = at(addDays(saturday, day))
    return { name: weekdayInWords.format(date), letter: weekdayLetter.format(date) }
  })
}

/** A day of the month or a year, in Persian digits: «۱۴۰۵», never «۱٬۴۰۵». */
export function persianNumber(value: number): string {
  return ungrouped.format(value)
}
