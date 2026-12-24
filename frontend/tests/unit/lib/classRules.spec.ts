import { readFileSync } from 'node:fs'
import { compile } from 'tailwindcss'
import { describe, expect, it } from 'vitest'

/*
  Class names that come to nothing. Tailwind writes no rule for a variant or a value it does not know, and says nothing.

  `fullscreen:overflow-auto` was one from 2026-12-17 to 2026-12-24: a dashboard in full screen stood on black in the light
  theme and could not be scrolled, with 2,082 pixels of cards in a window of 900. The test DOM has no Tailwind, so no
  component test could see it. Only names with a variant or a bracket are read: a plain word may be a class of our own.
*/
const sources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const UTILITY = /^(?:text|bg|border|flex|grid|gap|px|py|h|w|rounded)-/

/** Class attributes, the literals inside bound ones, and lists of utilities kept in the script. */
function classNames(source: string): string[] {
  const at = source.indexOf('<template>')
  const [script, template] = at < 0 ? [source, ''] : [source.slice(0, at), source.slice(at)]
  const lists: string[] = []
  for (const m of template.matchAll(/(?<![:\w-])(?:[a-z]+-)*class="([^"]*)"/g)) lists.push(m[1]!)
  for (const m of template.matchAll(/:(?:[a-z]+-)*class="([^"]*)"/g)) lists.push(...[...m[1]!.matchAll(/'([^']*)'/g)].map((s) => s[1]!))
  for (const m of script.matchAll(/'([^'\n]*)'/g)) if (m[1]!.includes(' ') && m[1]!.split(/\s+/).some((w) => UTILITY.test(w))) lists.push(m[1]!)
  return lists.flatMap((list) => list.split(/\s+/)).filter((name) => /[:[]/.test(name))
}

/** As a style sheet writes the name: every sign escaped, and a digit at the start by its code. */
const selector = (name: string) => `.${name.replace(/[^\w-]/g, '\\$&').replace(/^\d/, (digit) => `\\3${digit} `)}`

async function withoutRule(names: string[]): Promise<string[]> {
  const { build } = await compile(readFileSync('src/design-system/tokens.css', 'utf8'), {
    loadStylesheet: async (id, base) => ({ path: id, base, content: readFileSync(`node_modules/${id}/index.css`, 'utf8') }),
  })
  const css = build(names)
  return names.filter((name) => !css.includes(selector(name)))
}

describe('class names', () => {
  it('each have a rule in the style sheet', async () => {
    const files = new Map<string, string>()
    for (const [file, source] of Object.entries(sources)) for (const name of classNames(source)) files.set(name, file)
    expect(files.size).toBeGreaterThan(200)
    expect((await withoutRule([...files.keys()])).map((name) => `${files.get(name)}: ${name}`)).toEqual([])
  })

  it('are found wanting where Tailwind knows no such variant or value', async () => {
    expect(await withoutRule(['hover:underline', '2xl:grid-cols-4', 'h-[calc(100%-1rem)]', '[&_dt]:text-xs'])).toEqual([])
    expect(await withoutRule(['hovered:underline', '[&_dd]:tabular'])).toEqual(['hovered:underline', '[&_dd]:tabular'])
  })
})
