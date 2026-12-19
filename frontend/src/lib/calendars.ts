import { calendarWords } from './format'
import * as jalali from './jalali'

export { addDays, today } from './jalali'

type Parts = { year: number; month: number; day: number }
export interface Calendar {
  dir: 'ltr' | 'rtl'
  parts(iso: string): Parts
  iso(day: Parts): string | null
  length(year: number, month: number): number
  months: string[]
  shortMonths: string[]
  weekdays: { name: string; letter: string }[]
  weekday(iso: string): number
  number(value: number): string
  write(iso: string): string
  parse(value: string): string | null
  say(iso: string): string
  read(iso: string): string
  span(from: string, to: string): string
  alternate(iso: string): string
}

const en = calendarWords('en')
const fa = calendarWords('fa')
const months = Array.from({ length: 12 }, (_, i) => en.month(new Date(Date.UTC(2024, i, 1)).toISOString()))
const two = (n: number) => String(n).padStart(2, '0')

function gregorianDay({ year, month, day }: Parts) {
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  const expected = [String(year).padStart(4, '0'), two(month), two(day)].join('-')
  return year > 0 && year < 10000 && Number.isFinite(date.getTime()) && date.toISOString().startsWith(expected + 'T')
    ? expected : null
}

function readEnglish(text: string) {
  const input = jalali.plain(text)
  const numeric = /^(\d{4})\s*[/ .-]\s*(\d{1,2})\s*[/ .-]\s*(\d{1,2})$/.exec(input) ?? /^(\d{4})(\d{2})(\d{2})$/.exec(input)
  if (numeric) return gregorianDay({ year: Number(numeric[1]), month: Number(numeric[2]), day: Number(numeric[3]) })

  const words = /^(?:(\d{1,2})\s+)?([a-z]+)\.?(?:\s+(\d{1,2}))?,?\s+(\d{4})$/i.exec(input)
  if (!words || !!words[1] === !!words[3]) return null
  const label = words[2]!.toLowerCase()
  const month = months.findIndex(name => [name, name.slice(0, 3)].some(m => m.toLowerCase() === label)) + 1
  return gregorianDay({ year: Number(words[4]), month, day: Number(words[1] ?? words[3]) })
}

export const gregorian: Calendar = {
  dir: 'ltr',
  parts: iso => ({ year: +iso.slice(0, 4), month: +iso.slice(5, 7), day: +iso.slice(8, 10) }),
  iso: gregorianDay,
  length: (year, month) => {
    const date = new Date(0)
    date.setUTCFullYear(year, month, 0)
    return date.getUTCDate()
  },
  months,
  shortMonths: months.map(m => m.slice(0, 3)),
  // 1 January 2024 was Monday, the first day of a reporting week.
  weekdays: Array.from({ length: 7 }, (_, i) => {
    const name = en.weekday(jalali.addDays('2024-01-01', i))
    return { name, letter: name.slice(0, 2) }
  }),
  weekday: iso => (new Date(iso).getUTCDay() + 6) % 7,
  number: String,
  write: iso => iso,
  parse: readEnglish,
  say: en.spoken,
  read: en.read,
  span: en.span,
  alternate: en.alternate,
}

export const persian: Calendar = {
  dir: 'rtl',
  parts: jalali.toJalali,
  iso: jalali.fromJalali,
  length: jalali.monthLength,
  months: jalali.monthNames(),
  shortMonths: jalali.monthNames(),
  weekdays: jalali.weekdays(),
  weekday: jalali.weekdayOf,
  number: jalali.persianNumber,
  write: jalali.writeDay,
  parse: jalali.parseDay,
  say: jalali.dayInWords,
  read: fa.read,
  span: fa.span,
  alternate: fa.alternate,
}

export const calendarOf = (language: string) => language === 'fa' ? persian : gregorian

export function shiftMonth(calendar: Calendar, iso: string, by: number) {
  const parts = calendar.parts(iso)
  const index = parts.year * 12 + parts.month - 1 + by
  const year = Math.floor(index / 12)
  const month = index % 12 + 1
  return calendar.iso({ year, month, day: Math.min(parts.day, calendar.length(year, month)) }) ?? iso
}

export function monthGrid(calendar: Calendar, first: string) {
  const { year, month } = calendar.parts(first)
  const days = calendar.length(year, month)
  const offset = calendar.weekday(first)
  return Array.from({ length: 6 }, (_, row) =>
    Array.from({ length: 7 }, (_, col) => {
      const index = row * 7 + col - offset
      return index < 0 || index >= days ? null : jalali.addDays(first, index)
    }))
}

export function writeClock(calendar: Calendar, time: string) {
  return time.replace(/\d/g, digit => calendar.number(Number(digit)))
}

export function readClock(text: string) {
  const value = jalali.plain(text)
  const match = /^(\d{1,2})[:.\s]?(\d{2})$/.exec(value)
  if (!match && !/^\d{1,2}$/.test(value)) return null
  const hour = Number(match ? match[1] : value)
  const minute = Number(match?.[2] ?? 0)
  return hour < 24 && minute < 60 ? two(hour) + ':' + two(minute) : null
}
