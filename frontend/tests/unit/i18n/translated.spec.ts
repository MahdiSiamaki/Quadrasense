import { describe, expect, it } from 'vitest'
import { parse } from 'vue/compiler-sfc'

/*
  What has been translated stays translated (docs/architecture/22-internationalization.md): a template under these
  folders writes no word of its own, it asks the message files for it. English typed straight into a template is the
  one thing a Persian page cannot put right. A folder or a file is added here when its words are in both languages.
*/

const TRANSLATED = [
  '/src/App.vue',
  '/src/design-system/',
  '/src/features/auth/',
  '/src/features/dashboard/DashboardPage.vue',
  '/src/features/dashboard/components/',
  '/src/features/dashboard/widgets/devices/',
  '/src/features/dashboard/widgets/overview/',
  '/src/features/dashboard/widgets/tools/ExplorerQuerySettings.vue',
  '/src/features/devices/ModelArrivalsChart.vue',
  '/src/features/imports/UploadIndicator.vue',
  '/src/features/settings/AppearancePreview.vue',
  '/src/features/settings/AppearanceSettings.vue',
  '/src/features/settings/SettingsLayout.vue',
  '/src/features/shell/',
]

const sources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Attributes a person reads or hears. */
const SPOKEN = new Set(['aria-label', 'aria-description', 'title', 'placeholder', 'alt'])

/** Names that are the same in either language (the glossary's "Kept in English"). */
const NAMES = /\bQuadrasense\b/g

/** Two letters or more: the "i" of an information button is a drawing, not a word. */
const WORD = { test: (text: string) => /\p{L}{2,}/u.test(text.replace(NAMES, '')) }

/** The string literals of an expression, less the keys it looks messages up by. */
function literalsOf(expression: string): string[] {
  const withoutKeys = expression.replace(/\bt\(\s*(['"`])(?:(?!\1).)*\1/g, '')
  return [...withoutKeys.matchAll(/(['"`])((?:(?!\1).)*)\1/g)]
    .map((match) => match[2]!.replace(/\$\{[^}]*\}/g, ''))
    .filter((text) => WORD.test(text))
}

interface Node {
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
    if (prop.type === ATTRIBUTE && SPOKEN.has(prop.name) && WORD.test(prop.value?.content ?? '')) found.push(prop.value!.content)
    if (prop.type === DIRECTIVE && prop.name === 'bind' && SPOKEN.has(prop.arg?.content ?? '')) found.push(...literalsOf(prop.exp?.content ?? ''))
  }
  for (const child of [...(node.children ?? []), ...(node.branches ?? [])]) found.push(...wordsIn(child))
  return found
}

function wordsOf(source: string): string[] {
  const template = parse(source).descriptor.template
  return template?.ast ? wordsIn(template.ast as unknown as Node) : []
}

describe('translated pages and components', () => {
  it('write no words of their own', () => {
    const own = Object.entries(sources)
      .filter(([file]) => TRANSLATED.some((folder) => file.startsWith(folder)))
      .map(([file, source]) => [file, wordsOf(source)] as const)
      .filter(([, words]) => words.length > 0)
    expect(Object.fromEntries(own)).toEqual({})
  })

  it('recognises what it is looking for', () => {
    const template = (inside: string) => wordsOf(`<template><div>${inside}</div></template>`)
    expect(template('<p>No results</p>')).toEqual(['No results'])
    expect(template('<button aria-label="Close">&times;</button>')).toEqual(['Close'])
    expect(template(`<button :aria-label="open ? 'Hide' : 'Show'">i</button>`)).toEqual(['Hide', 'Show'])
    expect(template("<p>{{ open ? 'Hide detail' : label }}</p>")).toEqual(['Hide detail'])
    expect(template('<p :title="`About ${label}`">{{ value }}</p>')).toEqual(['About '])

    expect(template(`<p :title="t('kpi.about', { label })">{{ t('common.close') }} · {{ label }}</p>`)).toEqual([])
    expect(template('<svg class="size-4" aria-hidden="true"><path d="M4 4l16 16" /></svg>')).toEqual([])
  })
})
