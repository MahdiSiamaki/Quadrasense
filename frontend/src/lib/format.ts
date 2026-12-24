import { i18n } from '@/i18n'

/**
 * Number and identifier formatting.
 *
 * Locale is fixed per language rather than taken from the browser: a user whose OS is set to a locale
 * with different grouping separators should still see the same figure as the colleague they are
 * discussing it with. English is en-US. Persian follows the owner's rules of 2026-12-02
 * (docs/architecture/22-internationalization.md): Persian digits for quantities, percentages and
 * dates, Jalali dates with the Gregorian one on hover - and Latin digits for identifiers, an MSISDN,
 * an IMSI, an IMEI, a TAC, a sequence number, which are copied into other systems and must not
 * change form.
 */

const LOCALE = 'en-US'
const PERSIAN = 'fa-IR'
const JALALI = 'fa-IR-u-ca-persian'

function persian(): boolean {
  return i18n.global.locale.value === 'fa'
}

/** A list of names in a sentence follows the selected language, including the final conjunction. */
export function formatConjunction(names: string[]): string {
  return new Intl.ListFormat(persian() ? PERSIAN : LOCALE).format(names)
}

const numberFormats = new Map<string, Intl.NumberFormat>()

/** A number format in the person's language, built once for each set of options. */
function numbers(options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const locale = persian() ? PERSIAN : LOCALE
  const key = `${locale} ${JSON.stringify(options)}`
  let format = numberFormats.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    numberFormats.set(key, format)
  }
  return format
}

/**
 * Business dates are rendered in UTC, and that is a correctness rule rather than a preference.
 *
 * A business date is a calendar day with no time of day: `2026-07-02` is the day a file
 * describes, not an instant. Turning it into `2026-07-02T00:00:00Z` and then formatting it in
 * the reader's own zone shows the day BEFORE for everyone west of UTC - measured: New York, Los
 * Angeles and Honolulu all render that date as "Jul 1, 2026". A dashboard whose freshness card,
 * missing-day list and import history all shift by one day depending on who is looking is worse
 * than one that is merely wrong, because two colleagues comparing screens disagree.
 *
 * Timestamps are the opposite case and stay local: an import that ran at 08:31 happened at a
 * moment, and the reader wants it in their own time.
 */
const UTC = 'UTC'

/** 125939523 -> "125.9M". For headline figures where magnitude is the point. */
export function formatCompact(value: number): string {
  return numbers({ notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

/**
 * The same with its unit apart, where the language writes the unit as a word: «۱۲۵٫۹» and «میلیون», so that a large figure
 * can have a smaller word. An English unit is a letter, and stays with its figure.
 */
export function compactParts(value: number): { figure: string; unit: string } {
  const [figure = '', unit = ''] = formatCompact(value).split(/\s/)
  return { figure, unit }
}

/** 125939523 -> "125,939,523". For tooltips, tables and exports. */
export function formatFull(value: number): string {
  return numbers().format(value)
}

/**
 * "12.3%". A share above zero that would round to zero reads "<0.1%" instead: "0.00%" beside a
 * count of 1 says the row is empty when it is not.
 */
export function formatPercent(value: number, digits = 1): string {
  const smallest = 10 ** -digits
  if (value > 0 && value < smallest / 2) return `<${formatPercentPlain(smallest, digits)}`
  return formatPercentPlain(value, digits)
}

/** "12.3%", rounded and nothing more: for progress, a change, a figure whose zero is a zero. */
export function formatPercentPlain(value: number, digits = 1): string {
  // Rounded once, the same way in both languages. Intl rounds the shortest decimal and toFixed the binary value, so
  // 88.55 was 88.5% in English and ۸۸٫۶٪ in Persian - one share in ten, the API's having two decimals.
  const rounded = value.toFixed(digits)
  if (!persian()) return `${rounded}%`
  return `${numbers({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(rounded))}٪`
}

/** "+12.34%", "-9.30%", "0.00%": `formatSignedDecimal` as a percentage. */
export function formatSignedPercent(value: number, digits: number): string {
  return `${formatSignedDecimal(value, digits)}${persian() ? '٪' : '%'}`
}

/**
 * A signed decimal: "+12.34", "-9.30", "0.00". Grouped, so a model that grew from 3 bindings reads
 * "+41,233.33", and never "-0.00" for a change that rounds to nothing.
 */
export function formatSignedDecimal(value: number, digits: number): string {
  return numbers({
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: 'exceptZero',
  }).format(value)
}

/**
 * A decimal that is not a change: "12.3", "-4.5", "1,234.5". `formatSignedDecimal` without its plus sign - and, in
 * Persian, without the direction mark Intl puts before the sign - so it rounds the same way and never reads "-0.0".
 */
export function formatDecimal(value: number, digits: number): string {
  const parts = numbers({ minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'exceptZero' }).formatToParts(value)
  const plus = parts.findIndex((p) => p.type === 'plusSign')
  return parts
    .slice(plus + 1)
    .map((p) => p.value)
    .join('')
}

/** Signed, for net-change figures where direction carries the meaning. */
export function formatSigned(value: number): string {
  if (persian()) return numbers({ signDisplay: 'exceptZero' }).format(value)
  const sign = value > 0 ? '+' : ''
  return `${sign}${numbers().format(value)}`
}

/**
 * Groups a long identifier so it can be read and compared by eye.
 *
 * An IMEI is TAC(8) + serial(6); splitting on that boundary is not cosmetic,
 * it shows where the device model ends and the unit begins.
 */
export function formatImei(imei: string): string {
  if (imei.length !== 14) return imei
  return `${imei.slice(0, 8)} ${imei.slice(8)}`
}

/** MSISDN grouped for readability: 9121234567 -> "0912 123 4567". */
export function formatMsisdn(msisdn: string): string {
  if (msisdn.length !== 10) return msisdn
  return `0${msisdn.slice(0, 3)} ${msisdn.slice(3, 6)} ${msisdn.slice(6)}`
}

/**
 * Masks an identifier, keeping enough at each end to be recognisable.
 *
 * Masking is OFF by product decision, so this is not called on the normal path.
 * It exists because the capability was cheap to build now and would be a
 * refactor later if a regulator ever requires it - see PRIVACY_MASK_IDENTIFIERS.
 */
export function maskIdentifier(value: string, keepStart = 4, keepEnd = 3): string {
  if (value.length <= keepStart + keepEnd) return value
  return `${value.slice(0, keepStart)}${'*'.repeat(value.length - keepStart - keepEnd)}${value.slice(-keepEnd)}`
}

/**
 * Labels the time axis honestly.
 *
 * The delta files contain no date, so until the source supplies one the axis is
 * a delivery sequence number. Rendering a fabricated date here would be the
 * single easiest way to make the whole product quietly untrustworthy.
 */
export function formatSequence(sequence: number, dataDate: string | null): string {
  if (dataDate) return formatDayMonth(dataDate)
  // A sequence number is an identifier: Latin digits in either language.
  return `#${sequence}`
}

/** 1073741824 -> "1.0 GB". Binary units, because that is what a file system reports. */
export function formatBytes(bytes: number): string {
  const [value, digits, unit]: [number, number, string] =
    bytes < 1024
      ? [bytes, 0, 'B']
      : bytes < 1024 ** 2
        ? [bytes / 1024, 1, 'KB']
        : bytes < 1024 ** 3
          ? [bytes / 1024 ** 2, 1, 'MB']
          : [bytes / 1024 ** 3, 2, 'GB']
  const shown = persian()
    ? numbers({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
    : value.toFixed(digits)
  return `${shown} ${unit}`
}

/** 4404019 -> "4.2 MB/s". */
export function formatRate(bytesPerSecond: number): string {
  return `${formatBytes(Math.round(bytesPerSecond))}/s`
}

/**
 * Time still to go, said the way an estimate should be: roughly.
 *
 * "about 4 min left", never "3 min 52 s left" - the figure comes from a rate measured over a few
 * seconds or from past imports, and a precise-looking number would promise more than either
 * knows. Under a minute it says so rather than counting seconds down.
 */
export function formatTimeLeft(ms: number | null, form: 'left' | 'span' | 'sentence' = 'left'): string | null {
  if (ms === null || !Number.isFinite(ms)) return null
  const t = i18n.global.t
  const remaining = form === 'left'
  const start = form === 'sentence'
  if (ms < 60_000) return t(remaining ? 'time.lessThanMinute' : start ? 'time.shortStart' : 'time.shortSpan')

  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return t(remaining ? 'time.minutesLeft' : start ? 'time.minutesStart' : 'time.minutesSpan', { n: numbers().format(minutes) })

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest
    ? t(remaining ? 'time.hoursMinutesLeft' : start ? 'time.hoursMinutesStart' : 'time.hoursMinutesSpan', { hours: numbers().format(hours), minutes: numbers().format(rest) })
    : t(remaining ? 'time.hoursLeft' : start ? 'time.hoursStart' : 'time.hoursSpan', { hours: numbers().format(hours) })
}

/**
 * A duration in words, at one level of precision.
 *
 * "4m 12s" rather than "4 minutes and 12.31 seconds": the reader of an import list is
 * scanning for outliers, and every extra digit is one more thing to skip past.
 */
export function formatDuration(ms: number | null): string {
  if (ms === null) return '—'
  const t = i18n.global.t
  const n = (value: number) => numbers().format(value)
  if (ms < 1000) return t('duration.ms', { n: n(ms) })

  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return t('duration.seconds', { s: n(seconds) })

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('duration.minutes', { m: n(minutes), s: n(seconds % 60) })

  return t('duration.hours', { h: n(Math.floor(minutes / 60)), m: n(minutes % 60) })
}

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const timeOnly = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

const jalaliDateTime = new Intl.DateTimeFormat(JALALI, {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const persianTime = new Intl.DateTimeFormat(PERSIAN, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const jalaliDate = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: 'long', day: 'numeric', timeZone: UTC })
const jalaliDay = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: UTC })
const dayMonth = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', timeZone: UTC })
const jalaliDayMonth = new Intl.DateTimeFormat(JALALI, { month: 'long', day: 'numeric', timeZone: UTC })
const dayOnly = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', timeZone: UTC })
const jalaliDayOnly = new Intl.DateTimeFormat(JALALI, { day: 'numeric', timeZone: UTC })
const jalaliYear = new Intl.DateTimeFormat(JALALI, { year: 'numeric', timeZone: UTC })
const jalaliMonthKey = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: 'numeric', timeZone: UTC })
const persianGregorianMonth = new Intl.DateTimeFormat('fa-IR-u-ca-gregory', { year: 'numeric', month: 'long', timeZone: UTC })
const monthOnly = new Intl.DateTimeFormat(LOCALE, { month: 'short', timeZone: UTC })
const jalaliMonth = new Intl.DateTimeFormat(JALALI, { month: 'long', timeZone: UTC })
/** The Jalali day and month as numbers a program can read. */
const jalaliNumbers = new Intl.DateTimeFormat('en-US-u-ca-persian', { month: 'numeric', day: 'numeric', timeZone: UTC })
const DAY_MS = 86_400_000

/** "14 Jun 2026, 08:31" — absolute, for anything that will be quoted or compared. Jalali in Persian. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return (persian() ? jalaliDateTime : dateTime).format(new Date(iso))
}

/** "08:31:07" — for a timeline where the date is already established by context. */
export function formatTime(iso: string): string {
  return (persian() ? persianTime : timeOnly).format(new Date(iso))
}

/** Intraday chart ticks keep seconds. Hover identifies the day across midnight in both calendars. */
export function timeTick(iso: string) {
  const label = formatTime(iso)
  return { label, title: formatDateTimeBoth(iso) + ' · ' + label }
}

/** UTC names for a day in a picker. The reader's time zone only applies to moments. */
export function calendarWords(language: 'en' | 'fa') {
  const fa = language === 'fa'
  const day = fa ? jalaliDate : new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: UTC,
  })
  const spoken = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'full', timeZone: UTC })
  const month = new Intl.DateTimeFormat(LOCALE, { month: 'long', timeZone: UTC })
  const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: UTC })
  const other = new Intl.DateTimeFormat(fa ? 'fa-IR-u-ca-gregory' : 'en-US-u-ca-persian', {
    day: 'numeric', month: fa ? 'long' : 'short', year: 'numeric', timeZone: UTC,
  })
  return {
    read: (iso: string) => day.format(dayOf(iso)),
    span: (from: string, to: string) => day.formatRange(dayOf(from), dayOf(to)),
    alternate: (iso: string) => other.format(dayOf(iso)).replace(/\s*AP$/, ''),
    spoken: (iso: string) => spoken.format(dayOf(iso)),
    month: (iso: string) => month.format(dayOf(iso)),
    weekday: (iso: string) => weekday.format(dayOf(iso)),
  }
}

/** The day a business date names, as the instant its UTC day begins. */
function dayOf(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`)
}

/** "Feb 3, 2026" — a business date, which has no time of day to show. "۹ اسفند ۱۴۰۴" in Persian. */
export function formatDate(iso: string | null): string {
  if (!iso) return '—'
  if (persian()) return jalaliDate.format(dayOf(iso))
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: UTC,
  }).format(dayOf(iso))
}

/** "Feb 3, 2026 – Feb 9, 2026" — a window of business days. "۱۴ تا ۲۰ بهمن ۱۴۰۴" in Persian, as it is written there. */
export function formatDateRange(from: string | null, to: string | null): string {
  if (persian() && from && to && from <= to) return jalaliDate.formatRange(dayOf(from), dayOf(to))
  return `${formatDate(from)} – ${formatDate(to)}`
}

/** "Feb 28" — a day whose year is said elsewhere. "۹ اسفند" in Persian. */
export function formatDayMonth(iso: string): string {
  return (persian() ? jalaliDayMonth : dayMonth).format(dayOf(iso))
}

/** "May 8–10", "Apr 30 – May 2" — days in a row, the month said once when it is one. "۱۸ تا ۲۰ اردیبهشت" in Persian. */
export function formatDayRun(first: string, last: string): string {
  if (first === last) return formatDayMonth(first)
  if (persian()) {
    const oneMonth = jalaliMonthKey.format(dayOf(first)) === jalaliMonthKey.format(dayOf(last))
    return `${oneMonth ? jalaliDayOnly.format(dayOf(first)) : formatDayMonth(first)} تا ${formatDayMonth(last)}`
  }
  if (first.slice(0, 7) === last.slice(0, 7)) return `${formatDayMonth(first)}–${dayOnly.format(dayOf(last))}`
  return `${formatDayMonth(first)} – ${formatDayMonth(last)}`
}

/** "2026" — the year a day falls in, in the person's calendar. "۱۴۰۴" in Persian. */
export function formatYear(iso: string): string {
  if (!persian()) return iso.slice(0, 4)
  return jalaliYear.formatToParts(dayOf(iso)).find((part) => part.type === 'year')?.value ?? ''
}

/** "2019" — a Gregorian year standing alone, such as the one a model was allocated in: "۲۰۱۹" in Persian. */
export function formatGregorianYear(year: string | number): string {
  return persian() ? String(year).replace(/\d/g, (digit) => String.fromCharCode(0x06f0 + Number(digit))) : String(year)
}

/**
 * "Feb 2026" — a calendar month, given its first day.
 *
 * In Persian it is the same Gregorian month by its Persian name, "فوریهٔ ۲۰۲۶", and not a Jalali one. What is
 * counted by month is counted by Gregorian month, and February 2026 is 19 days of Bahman and 9 of Esfand: under
 * "بهمن ۱۴۰۴" the bar would be read as days it does not hold.
 */
export function formatMonth(iso: string | null): string {
  if (!iso) return '—'
  if (persian()) return persianGregorianMonth.format(dayOf(iso))
  return new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'short', timeZone: UTC }).format(dayOf(iso))
}

/**
 * "2026-03-01 01:00", in the reader's own time zone, as the moment beside it is: 21:30 UTC is already the next
 * day in Tehran, and the first ten characters of the timestamp would name the day before.
 */
function gregorianMoment(iso: string): string {
  const at = new Date(iso)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`
}

interface GregorianOptions {
  /** The last day of a window that starts at the date given. */
  to?: string | null
  /** `moment` for a timestamp, which has a time of day. */
  as?: 'day' | 'moment'
}

/**
 * The Gregorian date behind a Jalali one, as the data writes it. The data's business days, its file names and
 * every neighbouring system are Gregorian, so in Persian it stays one hover away (the owner, 2026-12-02). Empty in
 * English, where the date shown already is Gregorian.
 */
export function gregorianOf(iso: string | null, { to, as = 'day' }: GregorianOptions = {}): string {
  if (!iso || !persian()) return ''
  const one = (value: string) => (as === 'moment' ? gregorianMoment(value) : value.slice(0, 10))
  return to && to !== iso ? `${one(iso)} – ${one(to)}` : one(iso)
}

/** The title of a Jalali date: its Gregorian one, named as such. Empty in English. */
export function gregorianTitle(iso: string | null, options: GregorianOptions = {}): string {
  const date = gregorianOf(iso, options)
  return date && i18n.global.t('dates.gregorian', { date })
}

/**
 * Text that keeps its own order inside Persian words, for a place that takes no elements - a chart's canvas, a title.
 * On a page it is `<bdi>`. Nothing is added in English.
 */
export function isolated(text: string): string {
  return persian() ? `\u2068${text}\u2069` : text
}

/** A Jalali date with its Gregorian one in brackets, in this order whichever way the words around them read. */
function withGregorian(shown: string, gregorian: string): string {
  return gregorian ? isolated(`${shown} (${isolated(gregorian)})`) : shown
}

/**
 * A business date for a place with no hover of its own - a title, a chart's tooltip, a sentence built in code: in
 * Persian, both calendars.
 */
export function formatDateBoth(iso: string | null): string {
  return withGregorian(formatDate(iso), gregorianOf(iso))
}

/** A moment for a place with no hover of its own: in Persian, both calendars. */
export function formatDateTimeBoth(iso: string | null): string {
  return withGregorian(formatDateTime(iso), gregorianOf(iso, { as: 'moment' }))
}

/** `formatSequence` for a place with no hover of its own, a list's option or a chart's tooltip: in Persian, both calendars. */
export function formatSequenceBoth(sequence: number, dataDate: string | null): string {
  return withGregorian(formatSequence(sequence, dataDate), gregorianOf(dataDate))
}

/** The catalogue uses English month abbreviations irrespective of the page language. */
export function allocationDay(value: string | null): string | null {
  const match = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(value ?? '')
  if (!match) return null
  const month = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(match[2]!.toUpperCase()) + 1
  if (!month) return null
  const iso = `${match[3]}-${String(month).padStart(2, '0')}-${match[1]}`
  const day = dayOf(iso)
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(iso) ? iso : null
}

/** A date in plain text, including both calendars in a Persian tooltip. */
export function plainDay(iso: string): string {
  return formatDateBoth(iso)
}

export function plainRange(from: string, to: string): string {
  return withGregorian(formatDateRange(from, to), gregorianOf(from, { to }))
}

/** A Persian axis uses a compact day and adds the Gregorian day on a second line in reports. */
export function axisDay(iso: string, inReport = false): string {
  if (!persian()) return formatDate(iso)
  const jalali = jalaliDay.format(dayOf(iso))
  return inReport ? `${jalali}\n${iso.slice(0, 10)}` : jalali
}

export interface MonthStart {
  date: string
  label: string
  /** The first month of a year, whose label carries the year. */
  yearStart: boolean
}

/**
 * The first day of each month after `from`, up to `to`, for the scale under an axis of days: "Feb", "Jan 2027". In
 * Persian they are the Jalali months, "اسفند", "فروردین ۱۴۰۵" - landmarks to read a day by, not what is counted.
 */
export function monthStarts(from: string, to: string): MonthStart[] {
  const months: MonthStart[] = []
  const last = dayOf(to).getTime()
  for (let at = dayOf(from).getTime() + DAY_MS; at <= last; at += DAY_MS) {
    const day = new Date(at)
    const { dayOfMonth, month } = calendarParts(day)
    if (dayOfMonth !== 1) continue
    const date = day.toISOString().slice(0, 10)
    const name = (persian() ? jalaliMonth : monthOnly).format(day)
    // Put together here: Intl writes a Jalali month and its year the other way round, "۱۴۰۵ فروردین".
    months.push({ date, label: month === 1 ? `${name} ${formatYear(date)}` : name, yearStart: month === 1 })
  }
  return months
}

function calendarParts(day: Date): { dayOfMonth: number; month: number } {
  if (!persian()) return { dayOfMonth: day.getUTCDate(), month: day.getUTCMonth() + 1 }
  const parts = jalaliNumbers.formatToParts(day)
  const number = (type: 'day' | 'month') => Number(parts.find((part) => part.type === type)?.value)
  return { dayOfMonth: number('day'), month: number('month') }
}

const relativeEnglish = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })
const relativePersian = new Intl.RelativeTimeFormat(PERSIAN, { numeric: 'auto' })

/**
 * "2 hours ago". Paired with an absolute time in a tooltip, never used alone.
 *
 * Relative time answers "is this current?" at a glance, which is the question the freshness
 * widgets exist to answer. It is a poor answer to "exactly when?", which is why the absolute
 * form is always one hover away.
 */
export function formatRelative(iso: string | null, now: Date = new Date()): string {
  if (!iso) return i18n.global.t('time.never')

  const seconds = (new Date(iso).getTime() - now.getTime()) / 1000
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ]

  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) {
      return (persian() ? relativePersian : relativeEnglish).format(Math.round(seconds / size), unit)
    }
  }

  return i18n.global.t('time.justNow')
}
