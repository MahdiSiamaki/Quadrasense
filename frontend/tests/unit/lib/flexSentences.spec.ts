import { parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

/*
  A flex box makes an item of every child, and loose words are a child: "Data through <DateText />" in one is two
  items, and the space at the end of the first is dropped. The page then reads "Data throughOct 6, 2026" (Risk status,
  2026-12-02). A gap hides that, but the sentence still breaks into pieces on a narrow screen. Words and the date or
  the identifier among them share one inline box.

  Read from the sources: the test DOM lays nothing out.
*/

const pages = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** The components that stand inside a sentence. */
const INLINE = new Set(['DateText', 'DayRuns', 'DeliveryText', 'FirstSeen', 'HeldPeriods', 'IdentifierText'])

/** The parts of a template's tree read here; the numbers are the compiler's own (`NodeTypes`). */
interface TemplateNode {
  type: number
  tag?: string
  content?: unknown
  children?: TemplateNode[]
  props?: { type: number; name: string; value?: { content: string }; arg?: { content?: string }; exp?: { content?: string } }[]
}
const ELEMENT = 1
const TEXT = 2
const INTERPOLATION = 5
const ATTRIBUTE = 6

const FLEX = /(?:^|[\s'"`])(?:inline-)?(?:flex|grid)(?:$|[\s'"`])/

function read(source: string): { root: TemplateNode | null; script: string } {
  const { template, scriptSetup } = parse(source, { sourceMap: false }).descriptor
  return { root: (template?.ast ?? null) as unknown as TemplateNode | null, script: scriptSetup?.content ?? '' }
}

/** An element's class list as written. One put together in the script, `:class="classes"`, is looked for in the script. */
function classes(node: TemplateNode, script = ''): string {
  return (node.props ?? [])
    .map((prop) => {
      if (prop.type === ATTRIBUTE) return prop.name === 'class' ? (prop.value?.content ?? '') : ''
      if (prop.arg?.content !== 'class') return ''
      const bound = prop.exp?.content ?? ''
      return /^\w+$/.test(bound) ? script : bound
    })
    .join(' ')
}

const isFlex = (node: TemplateNode, script = '') => node.type === ELEMENT && FLEX.test(classes(node, script))

/** The slots a component lays out in a flex box of its own: what is put in them is a flex item. */
function flexSlotsOf(source: string): string[] {
  const found: string[] = []
  const { root, script } = read(source)
  const visit = (node: TemplateNode, inFlex: boolean) => {
    for (const child of node.children ?? []) {
      if (child.type !== ELEMENT) continue
      if (child.tag === 'slot') {
        if (inFlex) found.push(child.props?.find((prop) => prop.type === ATTRIBUTE && prop.name === 'name')?.value?.content ?? 'default')
        continue
      }
      // A `<template>` draws nothing of its own: what is in it stands where it stands.
      visit(child, child.tag === 'template' ? inFlex : isFlex(child, script))
    }
  }
  if (root) visit(root, false)
  return found
}

const FLEX_SLOTS = new Set(
  Object.entries(pages).flatMap(([file, source]) => {
    const name = file.slice(file.lastIndexOf('/') + 1, -'.vue'.length)
    return flexSlotsOf(source).map((slot) => `${name}#${slot}`)
  }),
)

/** The slot a `<template>` fills: `#actions`, `v-slot:actions`. Null for one that only groups. */
function slotName(node: TemplateNode): string | null {
  const slot = node.props?.find((prop) => prop.type !== ATTRIBUTE && prop.name === 'slot')
  return slot ? (slot.arg?.content ?? 'default') : null
}

/** What a box lays out: a grouping `<template>` draws nothing of its own, so its children stand in its place. */
function laidOut(node: TemplateNode): TemplateNode[] {
  return (node.children ?? []).flatMap((child) =>
    child.type === ELEMENT && child.tag === 'template' && slotName(child) === null ? laidOut(child) : [child],
  )
}

function mixes(children: TemplateNode[]): boolean {
  const inline = children.some((child) => child.type === ELEMENT && INLINE.has(child.tag ?? ''))
  const words = children.some(
    (child) => child.type === INTERPOLATION || (child.type === TEXT && String(child.content).trim() !== ''),
  )
  return inline && words
}

function brokenSentences(node: TemplateNode, component = ''): string[] {
  const broken: string[] = []
  const slot = node.type === ELEMENT && node.tag === 'template' ? slotName(node) : null
  const inFlex =
    isFlex(node) ||
    (node.type === ELEMENT && FLEX_SLOTS.has(`${node.tag}#default`)) ||
    (slot !== null && FLEX_SLOTS.has(`${component}#${slot}`))
  if (inFlex && mixes(laidOut(node))) broken.push(`<${node.tag} class="${classes(node)}">`)
  const owner = node.type === ELEMENT && node.tag !== 'template' ? (node.tag ?? '') : component
  return [...broken, ...(node.children ?? []).flatMap((child) => brokenSentences(child, owner))]
}

function brokenIn(source: string): string[] {
  const { root } = read(source)
  return root ? brokenSentences(root) : []
}

describe('a date or an identifier inside a sentence', () => {
  it('is in one box with its words, never a flex item of its own', () => {
    const offenders = Object.entries(pages).flatMap(([file, source]) => brokenIn(source).map((box) => `${file}: ${box}`))
    expect(offenders).toEqual([])
  })

  it('knows the components that lay out what they are given in a flex box', () => {
    // Its classes are put together in its script, so this is the one that shows they are found there.
    expect(FLEX_SLOTS).toContain('Button#default')
    expect(flexSlotsOf('<template><div class="flex"><slot name="actions" /></div></template>')).toEqual(['actions'])
    expect(flexSlotsOf('<template><div class="flex"><p><slot /></p></div></template>')).toEqual([])
  })

  it('recognises what it is looking for', () => {
    const page = (inner: string) => `<template>${inner}</template>`
    expect(brokenIn(page('<p class="inline-flex gap-1">Data through <DateText :value="d" /></p>'))).toHaveLength(1)
    expect(brokenIn(page('<p class="flex"><template v-if="d">As of <DateText :value="d" /></template></p>'))).toHaveLength(1)
    expect(brokenIn(page(`<p :class="on ? 'flex' : ''">{{ n }} days to <DateText :value="d" /></p>`))).toHaveLength(1)
    expect(brokenIn(page('<Button size="sm">Back to <IdentifierText :value="n" /></Button>'))).toHaveLength(1)
    expect(brokenIn(page('<Button size="sm"><span>Back to <IdentifierText :value="n" /></span></Button>'))).toEqual([])
    expect(brokenIn(page('<p class="inline-flex"><span>Data through <DateText :value="d" /></span></p>'))).toEqual([])
    expect(brokenIn(page('<li class="flex gap-3"><DateText :value="d" /><span>words</span></li>'))).toEqual([])
    expect(brokenIn(page('<p class="flex-1">Data through <DateText :value="d" /></p>'))).toEqual([])
  })
})
