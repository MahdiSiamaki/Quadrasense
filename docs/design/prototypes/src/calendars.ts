/**
 * One picker, two calendars.
 *
 * Everything a date control needs to know about a calendar is here and nowhere else, so the Gregorian and the Jalali
 * picker are the same component: the same cells, the same keys, the same messages. Days go in and out as the data has
 * them, "2026-12-13". The Jalali rules are the product's own (`@/lib/jalali`, ADR-033 Decision 8).
 */
import * as jalali from '@/lib/jalali'

export interface Calendar {
  system: 'gregorian' | 'jalali'
  dir: 'ltr' | 'rtl'
  parts(iso: string): { year: number; month: number; day: number }
  iso(year: number, month: number, day: number): string | null
  length(year: number, month: number): number
  months: readonly string[]
  shortMonths: readonly string[]
  /** In the week's own order. */
  week: ReadonlyArray<{ name: string; letter: string }>
  /** 0 for the day the week starts on: Saturday in Persian; Monday in English, as the product's weekly figures. */
  weekday(iso: string): number
  number(value: number): string
  /** As it is typed: "2026-12-13", «۱۴۰۵/۰۹/۲۲». */
  write(iso: string): string
  /** As it is read: "Dec 13, 2026", «۲۲ آذر ۱۴۰۵». */
  read(iso: string): string
  /** A period, with nothing said twice: "Dec 1 – 13, 2026", «۱۰ تا ۲۲ آذر ۱۴۰۵». */
  span(from: string, to: string): string
  /** With its weekday, for a screen reader. */
  say(iso: string): string
  /** The same day in the other calendar, in Latin or Persian figures as the page is. */
  other(iso: string): string
  parse(text: string): string | null
}

const at = (iso: string) => new Date(`${iso}T00:00:00Z`)
const two = (value: number) => String(value).padStart(2, '0')
const utc = (locale: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })

const gDay = utc('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
const gSay = utc('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
const jDay = utc('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' })
const jDayLatin = utc('en-US-u-ca-persian', { year: 'numeric', month: 'short', day: 'numeric' })
const gDayPersian = utc('fa-IR-u-ca-gregory', { year: 'numeric', month: 'long', day: 'numeric' })
const MONTHS = Array.from({ length: 12 }, (_, i) => utc('en-US', { month: 'long' }).format(new Date(Date.UTC(2026, i, 1))))
// 14 December 2026 is a Monday.
const WEEK = Array.from({ length: 7 }, (_, i) => utc('en-US', { weekday: 'long' }).format(new Date(Date.UTC(2026, 11, 14 + i))))

function gIso(year: number, month: number, day: number): string | null {
  const iso = `${year}-${two(month)}-${two(day)}`
  const ms = Date.UTC(year, month - 1, day)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === iso ? iso : null
}

/** "13 Dec 2026" and "Dec 13, 2026", beside what `parseDay` reads already: 2026-12-13, 2026/12/13, 20261213. */
function parseEnglish(text: string): string | null {
  const words = /^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(text.trim())
  const other = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(text.trim())
  const [day, name, year] = words ? [words[1], words[2], words[3]] : other ? [other[2], other[1], other[3]] : []
  if (!day || !name || !year) return jalali.parseDay(text)
  const month = MONTHS.findIndex((m) => m.toLowerCase().startsWith(name.toLowerCase()))
  return month < 0 ? null : gIso(Number(year), month + 1, Number(day))
}

export const gregorian: Calendar = {
  system: 'gregorian',
  dir: 'ltr',
  parts: (iso) => ({ year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) }),
  iso: gIso,
  length: (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate(),
  months: MONTHS,
  shortMonths: MONTHS.map((m) => m.slice(0, 3)),
  week: WEEK.map((name) => ({ name, letter: name.slice(0, 2) })),
  weekday: (iso) => (at(iso).getUTCDay() + 6) % 7,
  number: String,
  write: (iso) => iso,
  read: (iso) => gDay.format(at(iso)),
  span: (from, to) => gDay.formatRange(at(from), at(to)),
  say: (iso) => gSay.format(at(iso)),
  other: (iso) => jDayLatin.format(at(iso)).replace(/\s*AP$/, ''),
  parse: parseEnglish,
}

export const persian: Calendar = {
  system: 'jalali',
  dir: 'rtl',
  parts: jalali.toJalali,
  iso: (year, month, day) => jalali.fromJalali({ year, month, day }),
  length: jalali.monthLength,
  months: jalali.monthNames(),
  shortMonths: jalali.monthNames(),
  week: jalali.weekdays(),
  weekday: jalali.weekdayOf,
  number: jalali.persianNumber,
  write: jalali.writeDay,
  read: (iso) => jDay.format(at(iso)),
  span: (from, to) => jDay.formatRange(at(from), at(to)),
  say: jalali.dayInWords,
  other: (iso) => gDayPersian.format(at(iso)),
  parse: jalali.parseDay,
}

export const calendarOf = (language: string): Calendar => (language === 'fa' ? persian : gregorian)

export const addDays = jalali.addDays
/** The prototype's today, so a screen looks the same whenever it is opened. */
export const TODAY = '2026-12-13'

export function addMonths(calendar: Calendar, iso: string, months: number): string {
  const { year, month, day } = calendar.parts(iso)
  const index = year * 12 + (month - 1) + months
  const [y, m] = [Math.floor(index / 12), (index % 12) + 1]
  return calendar.iso(y, m, Math.min(day, calendar.length(y, m))) ?? iso
}

/** A month as weeks of seven days, with nothing where it has not begun or is over. */
export function weeksOf(calendar: Calendar, year: number, month: number): Array<Array<string | null>> {
  const first = calendar.iso(year, month, 1)
  if (!first) return []
  const days: Array<string | null> = Array.from({ length: calendar.weekday(first) }, () => null)
  for (let day = 0; day < calendar.length(year, month); day++) days.push(addDays(first, day))
  while (days.length < 42) days.push(null)
  return Array.from({ length: 6 }, (_, week) => days.slice(week * 7, week * 7 + 7))
}

/** "18:30" from 18:30, 1830, 9:05 or ۱۸:۳۰; null when it is no time of day. */
export function parseTime(text: string): string | null {
  const typed = text.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).trim()
  const match = /^(\d{1,2})[:.\s]?(\d{2})$/.exec(typed) ?? /^(\d{1,2})$/.exec(typed)
  if (!match) return null
  const [hour, minute] = [Number(match[1]), Number(match[2] ?? 0)]
  return hour < 24 && minute < 60 ? `${two(hour)}:${two(minute)}` : null
}

/** A time in the page's digits. */
export const writeTime = (time: string, language: string): string =>
  language === 'fa' ? time.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d))) : time
