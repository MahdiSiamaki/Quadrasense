import { describe, expect, it } from 'vitest'
import { parse } from 'vue/compiler-sfc'
import en from '@/i18n/locales/en.json'

/*
  What has been translated stays translated (docs/architecture/22-internationalization.md): a template under these
  folders writes no word of its own, it asks the message files for it. English typed straight into a template is the
  one thing a Persian page cannot put right. All application templates are covered.
*/

const sources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Attributes a person reads or hears. */
const SPOKEN = new Set(['aria-label', 'aria-description', 'title', 'placeholder', 'alt', 'optional-note'])

/** Names that are the same in either language (the glossary's "Kept in English"). */
const NAMES = /\bQuadrasense\b/g

/** Two letters or more: the "i" of an information button is a drawing, not a word. */
const WORD = { test: (text: string) => /\p{L}{2,}/u.test(text.replace(NAMES, '')) }

type Messages = { [key: string]: string | Messages }

/** Every message's key. */
const KEYS = new Set<string>()
function collect(messages: Messages, prefix: string) {
  for (const [name, value] of Object.entries(messages)) {
    if (typeof value === 'string') KEYS.add(prefix + name)
    else collect(value, `${prefix}${name}.`)
  }
}
collect(en as Messages, '')

/**
 * Where each `t(…)` call's first argument lies in an expression: the key it looks a message up by, however the template
 * chooses it - `t(open ? 'a.b' : 'c.d')`.
 */
function keyArguments(expression: string): Array<[number, number]> {
  const found: Array<[number, number]> = []
  for (const call of expression.matchAll(/\bt\(/g)) {
    const start = call.index + call[0].length
    let depth = 0
    let end = start
    for (; end < expression.length; end++) {
      const c = expression[end]!
      if (c === "'" || c === '"' || c === '`') {
        const close = expression.indexOf(c, end + 1)
        end = close < 0 ? expression.length : close
      } else if ('([{'.includes(c)) depth++
      else if (')]}'.includes(c)) {
        if (depth === 0) break
        depth--
      } else if (c === ',' && depth === 0) break
    }
    found.push([start, end])
  }
  return found
}

/**
 * A literal naming a message, or a key built from pieces whose fixed start begins one. Anything else is a word even as a
 * key: vue-i18n prints a key it does not have as it stands, so `t('Close')` writes English on a Persian page.
 */
function namesMessage(text: string): boolean {
  const hole = text.indexOf('${')
  if (hole < 0) return KEYS.has(text)
  const start = text.slice(0, hole)
  return start.includes('.') && [...KEYS].some((key) => key.startsWith(start))
}

/**
 * The string literals of an expression that write words: less the keys it looks messages up by, and the codes it
 * compares (`status === 'FAILED'`), which are tested, never written.
 */
function literalsOf(expression: string): string[] {
  // These are field selectors and sort keys, never words shown to a reader.
  if (/^(?:fieldErrors\['\w+'\]|sortMark\('\w+'\))$/.test(expression.trim())) return []
  const keys = keyArguments(expression)
  return [...expression.matchAll(/(['"`])((?:(?!\1).)*)\1/g)]
    .filter((match) => {
      const start = match.index
      const end = start + match[0].length
      if (/[!=]==\s*$/.test(expression.slice(0, start)) || /^\s*[!=]==/.test(expression.slice(end))) return false
      return !(keys.some(([from, to]) => from <= start && end <= to) && namesMessage(match[2]!))
    })
    .map((match) => match[2]!.replace(/\$\{[^}]*\}/g, ''))
    .filter((text) => WORD.test(text))
}

interface Node {
  tag?: string
  type: number
  content?: string | { content?: string }
  props?: Array<{ type: number; name: string; arg?: { content?: string }; value?: { content: string }; exp?: { content?: string } }>
  children?: Node[]
  branches?: Node[]
}

const TEXT = 2
const INTERPOLATION = 5
const ATTRIBUTE = 6
const DIRECTIVE = 7

function wordsIn(node: Node): string[] {
  const found: string[] = []
  if (node.type === TEXT && typeof node.content === 'string' && WORD.test(node.content)) found.push(node.content.trim())
  if (node.type === INTERPOLATION && typeof node.content === 'object') found.push(...literalsOf(node.content.content ?? ''))
  for (const prop of node.props ?? []) {
    if (prop.type === DIRECTIVE && prop.name === 'for') {
      // Inline lists can carry titles even when their children only render a variable.
      for (const match of (prop.exp?.content ?? '').matchAll(/\b(?:label|title|note|unit):\s*['"]([^'"]+)['"]/g)) {
        if (WORD.test(match[1]!)) found.push(match[1]!)
      }
    }
    if (prop.type === ATTRIBUTE && SPOKEN.has(prop.name) && WORD.test(prop.value?.content ?? '')) found.push(prop.value!.content)
    if (prop.type === DIRECTIVE && prop.name === 'bind' && SPOKEN.has(prop.arg?.content ?? '')) found.push(...literalsOf(prop.exp?.content ?? ''))
  }
  for (const child of [...(node.children ?? []), ...(node.branches ?? [])]) {
    // Commands and identifiers stay copyable. Still check a code block's attributes and prose.
    if (node.tag === 'code' && child.type === TEXT && typeof child.content === 'string') {
      const token = child.content.trim()
      if (/^(?:POST|\$[A-Z_]+|[\w-]*\.[\w.-]+|Import:RunWorkerInProcess=false)$/.test(token)) continue
      if (/^(?:--date$|--import-file |dotnet run --project )/.test(token)) continue
    }
    found.push(...wordsIn(child))
  }
  return found
}

function wordsOf(source: string): string[] {
  const template = parse(source).descriptor.template
  return template?.ast ? wordsIn(template.ast as unknown as Node) : []
}

describe('translated pages and components', () => {
  it('write no words of their own', () => {
    const own = Object.entries(sources)
      .map(([file, source]) => [file, wordsOf(source)] as const)
      .filter(([, words]) => words.length > 0)
    expect(Object.fromEntries(own)).toEqual({})
  })

  it('recognises what it is looking for', () => {
    const template = (inside: string) => wordsOf(`<template><div>${inside}</div></template>`)
    expect(template('<TextField optional-note="optional" />')).toEqual(['optional'])
    expect(template("<p v-for=\"row in [{ label: 'Phone' }]\">{{ row.label }}</p>")).toEqual(['Phone'])
    expect(template('<code>device.identifiers</code>')).toEqual([])
    expect(template('<code>Close this panel</code>')).toEqual(['Close this panel'])
    expect(template('<p>No results</p>')).toEqual(['No results'])
    expect(template('<button aria-label="Close">&times;</button>')).toEqual(['Close'])
    expect(template(`<button :aria-label="open ? 'Hide' : 'Show'">i</button>`)).toEqual(['Hide', 'Show'])
    expect(template("<p>{{ open ? 'Hide detail' : label }}</p>")).toEqual(['Hide detail'])
    expect(template('<p :title="`About ${label}`">{{ value }}</p>')).toEqual(['About '])

    expect(template(`<p :title="t('kpi.about', { label })">{{ t('common.close') }} · {{ label }}</p>`)).toEqual([])
    expect(template(`<p>{{ t(open ? 'common.close' : 'common.share') }}</p>`)).toEqual([])
    expect(template(`<p :title="t(status === 'FAILED' ? 'common.on' : 'common.off', { n })">{{ n }}</p>`)).toEqual([])
    expect(template('<p>{{ t(`nav.${key}`) }}</p>')).toEqual([])

    // A key is a key only if it names a message; written out, it is shown as it stands.
    expect(template(`<p>{{ t('Close') }}</p>`)).toEqual(['Close'])
    expect(template(`<p>{{ t(open ? 'Hide' : 'common.close') }}</p>`)).toEqual(['Hide'])
    expect(template('<p>{{ t(`Hello ${name}`) }}</p>')).toEqual(['Hello '])
    expect(template(`<p>{{ 'common.close' }}</p>`)).toEqual(['common.close'])
    expect(template(`<p>{{ t('common.close', { what: open ? 'Hide' : 'common.share' }) }}</p>`)).toEqual(['Hide', 'common.share'])
    expect(template('<svg class="size-4" aria-hidden="true"><path d="M4 4l16 16" /></svg>')).toEqual([])
  })
})
