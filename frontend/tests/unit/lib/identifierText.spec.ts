import { describe, expect, it } from 'vitest'

/*
  On a right-to-left page the browser draws "0912 345 6789" as "6789 345 0912", an IMEI with its serial first, and a
  masked identifier with its ends swapped. Every page that shows one did so in Persian until 2026-12-02: a number a
  person reads out wrong. `IdentifierText` keeps it left to right, so every identifier on a page goes through it.

  Read from the sources, as the other traps are: the test DOM lays nothing out, and a page that writes the digits
  itself looks perfectly right in English.
*/

const sources = {
  ...import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

/** Grouping an identifier makes text of it, and text has no direction of its own. */
const GROUPED = /\b(?:formatMsisdn|formatImei)\b/

/** Who may group one into text, and why. */
const ALLOWED: Record<string, string> = {
  '/src/lib/format.ts': 'where they are',
  '/src/design-system/IdentifierText.vue': 'the component that writes identifiers',
  '/src/features/explorer/ResultGrid.vue': "a button's spoken name, which is never drawn",
  '/src/features/timeline/TimelineView.vue': "the chart's rows, in a box that is left to right; the table passes them to IdentifierText",
}

/** An identifier printed as it came: `{{ row.imei }}`, `{{ match.msisdn }}`, `{{ iccid }}`. */
const RAW = /\{\{\s*(?:[\w$]+!?\??\.)*(?:msisdn|imsi|imei|iccid)\s*\}\}/i

/** A name printed as it came: `row.vendor`, `m.model`; not the message a column's title comes from. */
const NAME = /(?<!['.\w])[\w$]+!?\??\.(?:model|marketingName|brand|manufacturer|vendor)\b(?!')/

/** Comments are prose: they may name a formatter without calling it. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')
}

const files = Object.entries(sources).map(([file, source]) => [file, code(source)] as const)

describe('every identifier is written by IdentifierText', () => {
  it('reads the sources', () => {
    expect(files.length).toBeGreaterThan(200)
  })

  it('lets no page group one into text of its own', () => {
    const offenders = files.filter(([file, source]) => !(file in ALLOWED) && GROUPED.test(source)).map(([file]) => file)
    expect(offenders).toEqual([])
  })

  it('keeps the list of exceptions true', () => {
    const stale = Object.keys(ALLOWED).filter((allowed) => !files.some(([file, source]) => file === allowed && GROUPED.test(source)))
    expect(stale).toEqual([])
  })

  it('prints none as it came', () => {
    const offenders = files.filter(([file, source]) => file.endsWith('.vue') && RAW.test(source)).map(([file]) => file)
    expect(offenders).toEqual([])
  })

  /*
    A model or a maker is written in Latin letters and often starts or ends with a digit, a bracket or a full stop. On a
    Persian page those went to the wrong end: "1130201-BV", of the brand "Not Known", was drawn "BV · Not Known-1130201".
  */
  it("gives a model's and a maker's name a direction of its own", () => {
    const offenders = files.filter(([file]) => file.endsWith('.vue')).flatMap(([file, source]) => [...source.matchAll(/\{\{([^}]*)\}\}/g)]
      .filter((m) => NAME.test(m[1]!) && !m[1]!.includes('isolated(')
        && source.lastIndexOf('<bdi', m.index) <= source.lastIndexOf('</bdi>', m.index))
      .map((m) => `${file} ${m[0]}`))
    expect(offenders).toEqual([])
  })

  it('recognises what it is looking for', () => {
    expect(NAME.test(' m.model ?? t(\'dashboard.cards.newModels.notInGsma\') ')).toBe(true)
    expect(NAME.test(" t('risk.columns.model') ")).toBe(false)
    expect(GROUPED.test("import { formatFull, formatImei } from '@/lib/format'")).toBe(true)
    expect(RAW.test('{{ row.imei }}')).toBe(true)
    expect(RAW.test('{{ match!.msisdn }}')).toBe(true)
    expect(RAW.test('{{ b?.imsi }}')).toBe(true)
    expect(RAW.test('{{ iccid }}')).toBe(true)
    // A count of them is not one of them.
    expect(RAW.test('{{ formatFull(data.numbers) }}')).toBe(false)
    expect(RAW.test('{{ imsiCount }}')).toBe(false)
  })
})
