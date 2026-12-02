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
  if (!persian()) {
    if (value > 0 && value < smallest / 2) return `<${smallest.toFixed(digits)}%`
    return `${value.toFixed(digits)}%`
  }
  const decimals = numbers({ minimumFractionDigits: digits, maximumFractionDigits: digits })
  if (value > 0 && value < smallest / 2) return `<${decimals.format(smallest)}٪`
  return `${decimals.format(value)}٪`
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

/** MSISDN grouped for readability: 9140257910 -> "0914 025 7910". */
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
  if (dataDate) {
    return new Intl.DateTimeFormat(persian() ? JALALI : LOCALE, {
      month: persian() ? 'long' : 'short',
      day: 'numeric',
      timeZone: UTC,
    }).format(new Date(dataDate))
  }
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
export function formatTimeLeft(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms)) return null
  const t = i18n.global.t
  if (ms < 60_000) return t('time.lessThanMinute')

  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return t('time.minutesLeft', { n: numbers().format(minutes) })

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest
    ? t('time.hoursMinutesLeft', { hours: numbers().format(hours), minutes: numbers().format(rest) })
    : t('time.hoursLeft', { hours: numbers().format(hours) })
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
const jalaliMonth = new Intl.DateTimeFormat(JALALI, { year: 'numeric', month: 'long', timeZone: UTC })

/** "14 Jun 2026, 08:31" — absolute, for anything that will be quoted or compared. Jalali in Persian. */
export function formatDateTime(iso: string | null): string {
  if (!iso) return '—'
  return (persian() ? jalaliDateTime : dateTime).format(new Date(iso))
}

/** "08:31:07" — for a timeline where the date is already established by context. */
export function formatTime(iso: string): string {
  return (persian() ? persianTime : timeOnly).format(new Date(iso))
}

/** "Feb 3, 2026" — a business date, which has no time of day to show. "۹ اسفند ۱۴۰۴" in Persian. */
export function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  if (persian()) return jalaliDate.format(day)
  return new Intl.DateTimeFormat(LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: UTC,
  }).format(day)
}

/** "Feb 2026" — a calendar month, given its first day. "اسفند ۱۴۰۴" in Persian, month first as it is written. */
export function formatMonth(iso: string | null): string {
  if (!iso) return '—'
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  if (persian()) {
    const parts = jalaliMonth.formatToParts(day)
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? ''
    return `${part('month')} ${part('year')}`
  }
  return new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'short', timeZone: UTC }).format(day)
}

/**
 * The Gregorian date, for the title of a Jalali one: the data's business days, its file names and every
 * neighbouring system are Gregorian, so in Persian it stays one hover away (the owner, 2026-12-02). Empty in
 * English, where the date shown already is Gregorian.
 */
export function gregorianTitle(iso: string | null): string {
  if (!iso || !persian()) return ''
  return i18n.global.t('dates.gregorian', { date: iso.slice(0, 10) })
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
