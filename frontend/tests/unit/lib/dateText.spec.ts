import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@/i18n'
import { allocationDay, axisDay, plainDay, plainRange } from '@/lib/format'

describe('dates inside charts and the catalogue', () => {
  afterEach(() => setLanguage('en'))

  it('uses the same English spelling on the axis and in the tooltip', () => {
    setLanguage('en')
    expect(axisDay('2026-12-09')).toBe('Dec 9, 2026')
    expect(plainDay('2026-12-09')).toBe('Dec 9, 2026')
    expect(plainRange('2026-12-08', '2026-12-09')).toBe('Dec 8, 2026 – Dec 9, 2026')
  })

  it('reads both GSMA spellings and leaves other text for display as supplied', () => {
    expect(allocationDay('29-Aug-2023')).toBe('2023-08-29')
    expect(allocationDay('29-AUG-2023')).toBe('2023-08-29')
    expect(allocationDay('not supplied')).toBeNull()
    expect(allocationDay('31-Feb-2023')).toBeNull()
    expect(allocationDay('29-XXX-2023')).toBeNull()
  })
})

/*
  In Persian a date is Jalali and its Gregorian one is a hover away (the owner, 2026-12-02; ADR-033). That holds
  everywhere only if one component writes the dates: `DateText`, with `DayRuns` for lists of days. Before it, 59
  components called the formatters themselves and none but the top bar had the hover.

  Read from the sources, as the other traps are: a page that calls a formatter renders a perfectly good date, and
  no test of that page would notice the missing title.
*/

const sources = {
  ...import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

/** The formatters that give a date without its Gregorian one. Those whose name ends in `Both` carry it. */
const FORMATTER = /\b(?:formatDate|formatDateTime|formatDateRange|formatDayMonth|formatDayRun|formatRelative|formatTime)\b/

/** Who may call them, and why. */
const ALLOWED: Record<string, string> = {
  '/src/lib/format.ts': 'where they are',
  '/src/design-system/DateText.vue': 'the component that writes dates',
  '/src/features/shell/AppTopBar.vue': 'a translated sentence with the date inside; the Gregorian one is in its own title',
  '/src/features/timeline/TimelineChart.vue': 'measures the width the end label will take; DateText draws it',
  '/src/features/devices/ModelArrivalsChart.vue': 'an axis label; the tooltip has both calendars',
  '/src/features/auth/failureWords.ts': '"in 14 minutes" inside a sentence, with no date in it',
}

/** Who may ask the browser for a calendar: the formatters, and the Jalali calendar a date is typed and picked in. */
const CALENDARS = ['/src/lib/format.ts', '/src/lib/jalali.ts']

/** A date formatted by the browser rather than by lib/format: the reader's own locale, and no calendar of ours. */
const BROWSER_FORMAT = /\.toLocale(?:Date|Time)?String\(|\bIntl\.\w/

/** A date printed as the API sent it: `{{ row.expiresAt }}`, `{{ data.asOfDate }}`. */
const RAW_DATE = /\{\{\s*[\w.?!]*(?:[dD]ate|At|Day|day)\s*\}\}/

/** Comments are prose: they may name a formatter without calling it. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')
}

const files = Object.entries(sources).map(([file, source]) => [file, code(source)] as const)

describe('every date is written by DateText', () => {
  it('reads the sources', () => {
    expect(files.length).toBeGreaterThan(200)
  })

  it('lets no page write a date of its own', () => {
    const offenders = files.filter(([file, source]) => !(file in ALLOWED) && FORMATTER.test(source)).map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it('keeps the list of exceptions true', () => {
    const stale = Object.keys(ALLOWED).filter((allowed) => !files.some(([file, source]) => file === allowed && FORMATTER.test(source)))
    expect(stale).toEqual([])
  })

  it('leaves formatting to lib/format, never to the browser', () => {
    const offenders = files
      .filter(([file]) => !CALENDARS.includes(file))
      .filter(([, source]) => BROWSER_FORMAT.test(source))
      .map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it('prints no date as the API sent it', () => {
    const offenders = files.filter(([file, source]) => file.endsWith('.vue') && RAW_DATE.test(source)).map(([file]) => file)
    // The help page's examples are prose: how a file's name is read, in words.
    expect(offenders.filter((file) => file !== '/src/features/help/ImportingFilesGuide.vue')).toEqual([])
  })

  it('recognises what it is looking for', () => {
    expect(FORMATTER.test("import { formatDate } from '@/lib/format'")).toBe(true)
    expect(FORMATTER.test('formatDateBoth(x); formatDateTimeBoth(y); formatTimeLeft(z)')).toBe(false)
    expect(BROWSER_FORMAT.test("new Date(x).toLocaleDateString('en-GB')")).toBe(true)
    expect(BROWSER_FORMAT.test('new Intl.DateTimeFormat()')).toBe(true)
    expect(RAW_DATE.test('{{ list.expiresAt }}')).toBe(true)
    expect(RAW_DATE.test('{{ formatFull(list.numbers) }}')).toBe(false)
  })
})
