import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import baseline from './logicalDirection.baseline.json'

/*
  Persian reads right to left, so a side named in the markup is the wrong side half the time
  (docs/architecture/22-internationalization.md). Logical properties - ms-/me-, ps-/pe-, start-/end-,
  text-start/text-end, border-s/border-e, rounded-s/rounded-e - follow the page's direction; left and
  right do not.

  Read from the sources, as the other traps are: the test DOM neither lays out nor loads Tailwind.
  The files written before Persian keep the count they had on 2026-12-02 (the baseline) and may only
  go down; every other file has none. A file converted to logical properties lowers its line in the
  baseline, so the allowance never grows back. To rewrite the baseline after converting files:
  UPDATE_DIRECTION_BASELINE=1 npx vitest run tests/unit/lib/logicalDirection.spec.ts
*/

const scripts = {
  ...import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

const stylesheets = import.meta.glob('/src/**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Tailwind utilities that name a side, with any variant or a negative in front. */
const PHYSICAL_UTILITY = new RegExp(
  [
    String.raw`(?<![\w-])-?(?:m[lr]|p[lr]|scroll-m[lr]|scroll-p[lr]|left|right)-(?:\[|\d|px\b|auto\b|full\b)`,
    String.raw`(?<![\w-])(?:text|float|clear)-(?:left|right)(?![\w-])`,
    String.raw`(?<![\w-])rounded-(?:[lr]|tl|tr|bl|br)(?![a-z])`,
    String.raw`(?<![\w-])border-[lr](?![a-z])`,
  ].join('|'),
  'g',
)

/** CSS properties that name a side. */
const PHYSICAL_PROPERTY =
  /(?<![\w-])(?:(?:margin|padding|border)-(?:left|right)|left|right)\s*:|text-align\s*:\s*(?:left|right)|float\s*:\s*(?:left|right)/g

function styleBlocks(vue: string): string {
  return [...vue.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]).join('\n')
}

function countIn(file: string, source: string): number {
  if (file.endsWith('.css')) return source.match(PHYSICAL_PROPERTY)?.length ?? 0
  const utilities = source.match(PHYSICAL_UTILITY)?.length ?? 0
  const properties = file.endsWith('.vue') ? (styleBlocks(source).match(PHYSICAL_PROPERTY)?.length ?? 0) : 0
  return utilities + properties
}

const counts = Object.fromEntries(
  Object.entries({ ...scripts, ...stylesheets })
    .map(([file, source]) => [file, countIn(file, source)] as const)
    .filter(([, count]) => count > 0)
    .sort(([a], [b]) => a.localeCompare(b)),
) as Record<string, number>

const allowed = baseline as Record<string, number>

describe('sides are logical, so the page reads right to left too', () => {
  if (process.env['UPDATE_DIRECTION_BASELINE']) {
    it('rewrites the baseline', () => {
      writeFileSync(
        resolve(__dirname, 'logicalDirection.baseline.json'),
        `${JSON.stringify(counts, null, 2)}\n`,
      )
    })
    return
  }

  it('adds no physical side to any file', () => {
    const grown = Object.entries(counts)
      .filter(([file, count]) => count > (allowed[file] ?? 0))
      .map(([file, count]) => `${file}: ${count}, allowed ${allowed[file] ?? 0}`)
    expect(grown).toEqual([])
  })

  it('keeps the baseline as low as the files are', () => {
    const lower = Object.entries(allowed)
      .filter(([file, count]) => (counts[file] ?? 0) < count)
      .map(([file, count]) => `${file}: ${counts[file] ?? 0}, baseline ${count}`)
    expect(lower).toEqual([])
  })

  it('recognises what it is looking for', () => {
    expect(countIn('/x.vue', '<div class="ml-2 hover:pr-4 -left-1 text-right rounded-tl-md border-l-2">')).toBe(6)
    expect(countIn('/x.vue', '<div class="ms-2 pe-4 start-0 text-end rounded-lg border-red-500 text-left-x">')).toBe(0)
    expect(countIn('/x.css', '.a { margin-left: 1px; left: 0; text-align: right }')).toBe(3)
    expect(countIn('/x.css', '.a { margin-inline-start: 1px; inset-inline-start: 0; text-align: start }')).toBe(0)
  })
})
