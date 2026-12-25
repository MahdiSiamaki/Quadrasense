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
  loc?: { start: { line: number } }
}
const ELEMENT = 1
const TEXT = 2
const COMMENT = 3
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

/** A whole sentence with a date among its words. Without a `tag` it draws no box, so each of its pieces is an item. */
const isSentence = (node: TemplateNode) =>
  node.type === ELEMENT && node.tag === 'I18nT' && !node.props?.some((prop) => prop.name === 'tag' || prop.arg?.content === 'tag')

function mixes(children: TemplateNode[]): boolean {
  if (children.some(isSentence)) return true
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

/*
  Vue drops the line break between two elements: a <span> on one line and an <I18nT> on the next are drawn with no space
  between them. The audit log said "Sealed and intact.Every one of 1,004 entries…" until 2026-12-24, and eight more places
  ran their words together the same way. The space is written out, `{{ ' ' }}`, or stands inside one of the two.
*/

/** Elements that stand in a line of text, and so do the components drawn by one of them. A button has padding of its own. */
const IN_LINE = new Set(['span', 'bdi', 'strong', 'em', 'b', 'i', 'small', 'code', 'a', 'time', 'abbr', 'RouterLink', 'I18nT'])
const BLOCK = /(?:^|[\s'"`])(?:block|flex|grid|absolute|sr-only|hidden|table|w-full)!?(?:$|[\s'"`])/
const attribute = (node: TemplateNode, name: string) => node.props?.find((prop) => prop.type === ATTRIBUTE && prop.name === name)?.value?.content
const directive = (node: TemplateNode, ...names: string[]) => !!node.props?.some((prop) => prop.type !== ATTRIBUTE && names.includes(prop.name))

function inLine(node: TemplateNode): boolean {
  if (node.type !== ELEMENT || BLOCK.test(classes(node)) || ['li', 'p', 'div', 'dd', 'td'].includes(attribute(node, 'tag') ?? '')) return false
  return IN_LINE.has(node.tag ?? '')
}
for (let before = 0; before < IN_LINE.size;) {
  before = IN_LINE.size
  for (const [file, source] of Object.entries(pages)) {
    const drawn = (read(source).root?.children ?? []).filter((child) => child.type === ELEMENT)
    if (drawn.length && drawn.every(inLine)) IN_LINE.add(file.slice(file.lastIndexOf('/') + 1, -'.vue'.length))
  }
}

/** Whether it says anything: a drawing made of empty boxes has no words to run together. */
const says = (node: TemplateNode): boolean =>
  node.type === INTERPOLATION || (node.type === TEXT && String(node.content).trim() !== '') ||
  (node.type === ELEMENT && (/^[A-Z]/.test(node.tag ?? '') || (node.children ?? []).some(says)))

/** A space of its own at the edge that meets its neighbour, written as text or as `{{ ' ' }}`. */
function spaceAt(node: TemplateNode, edge: 0 | -1): boolean {
  const child = (node.children ?? []).at(edge)
  if (child?.type === TEXT) return (edge === 0 ? /^\s/ : /\s$/).test(String(child.content))
  if (child?.type === INTERPOLATION) return (edge === 0 ? /^['"`]\s/ : /\s['"`]$/).test(String((child.content as { content?: string }).content).trim())
  return child?.type === ELEMENT && !/^[A-Z]/.test(child.tag ?? '') && spaceAt(child, edge)
}
const MARGIN = { before: /(?:^|[\s'"`])(?:ms|mx|m)-/, after: /(?:^|[\s'"`])(?:me|mx|m)-/ }

/** What a box lays out, and of each `v-if` it is under, which branch. */
interface Placed { node: TemplateNode; branches: Map<TemplateNode, number> }
function placed(box: TemplateNode, under: Placed['branches'] = new Map()): Placed[] {
  let first = box
  let branch = 0
  return (box.children ?? []).filter((child) => child.type !== COMMENT).flatMap((child) => {
    if (directive(child, 'else', 'else-if')) branch += 1
    else [first, branch] = [child, 0]
    const branches = new Map(under).set(first, branch)
    return child.tag === 'template' && slotName(child) === null ? placed(child, branches) : [{ node: child, branches }]
  })
}

/** The pairs that can stand side by side. Two branches of one `v-if` never do. */
function neighbours(box: TemplateNode): [TemplateNode, TemplateNode][] {
  const list = placed(box)
  const never = (a: Placed, b: Placed) => [...a.branches].some(([chain, branch]) => (b.branches.get(chain) ?? branch) !== branch)
  return list.flatMap((next, i) => {
    const before = list.slice(0, i).findLast((one) => !never(one, next))
    return before ? [[before.node, next.node] as [TemplateNode, TemplateNode]] : []
  })
}

const touching = (before: TemplateNode, next: TemplateNode) =>
  inLine(before) && inLine(next) && says(before) && says(next) && !spaceAt(before, -1) && !spaceAt(next, 0) &&
  !MARGIN.after.test(classes(before)) && !MARGIN.before.test(classes(next))

function joinedWords(node: TemplateNode, component = ''): string[] {
  const slot = node.type === ELEMENT && node.tag === 'template' ? slotName(node) : null
  const flex = isFlex(node) || FLEX_SLOTS.has(`${node.tag}#default`) || (slot !== null && FLEX_SLOTS.has(`${component}#${slot}`))
  // A page's own top level and a grouping `<template>` are laid out by whatever holds them.
  const holds = node.type === ELEMENT && (node.tag !== 'template' || slot !== null) && !flex
  const joined = holds ? neighbours(node).filter(([a, b]) => touching(a, b)).map(([a, b]) => `line ${b.loc?.start.line}: <${a.tag}> <${b.tag}>`) : []
  const repeated = holds
    ? laidOut(node).filter((one) => directive(one, 'for') && touching(one, one)).map((one) => `line ${one.loc?.start.line}: each <${one.tag}>`) : []
  const owner = node.type === ELEMENT && node.tag !== 'template' ? (node.tag ?? '') : component
  return [...joined, ...repeated, ...(node.children ?? []).flatMap((child) => joinedWords(child, owner))]
}
const joinedIn = (source: string) => {
  const { root } = read(source)
  return root ? joinedWords(root) : []
}

describe('two pieces of a sentence written on two lines', () => {
  it('keep the space between them', () => {
    const offenders = Object.entries(pages).flatMap(([file, source]) => joinedIn(source).map((pair) => `${file} ${pair}`))
    expect(offenders).toEqual([])
  })

  it('recognises what it is looking for', () => {
    const page = (inner: string) => `<template><p>${inner}</p></template>`
    expect(joinedIn(page('<span>Sealed.</span>\n<I18nT keypath="k" />'))).toHaveLength(1)
    expect(joinedIn(page('<bdi>{{ name }}</bdi>\n<span v-if="type">({{ type }})</span>'))).toHaveLength(1)
    expect(joinedIn(page('<bdi v-if="name">{{ name }}</bdi><IdentifierText v-else :value="id" />\n<span>({{ type }})</span>'))).toHaveLength(1)
    expect(joinedIn(page('<template v-if="email"> · <bdi>{{ email }}</bdi></template>\n<span><I18nT keypath="k" /></span>'))).toHaveLength(1)
    expect(joinedIn(page('<code v-for="s in scopes" :key="s">{{ s }}</code>'))).toHaveLength(1)
    expect(joinedIn(page(`<span>Sealed.</span>{{ ' ' }}\n<I18nT keypath="k" />`))).toEqual([])
    expect(joinedIn(page('<bdi>{{ name }}</bdi>\n<span> · {{ brand }}</span>'))).toEqual([])
    expect(joinedIn(page('<bdi>{{ name }}</bdi>\n<StatusBadge class="ms-1.5">new</StatusBadge>'))).toEqual([])
    expect(joinedIn(page('<span v-if="dump">Initial dump</span>\n<template v-else><DateText :value="d" /></template>'))).toEqual([])
    expect(joinedIn('<template><p class="flex gap-2"><span>a</span>\n<span>b</span></p></template>')).toEqual([])
  })
})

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
    expect(brokenIn(page('<span class="inline-flex gap-2"><I18nT keypath="k"><template #day /></I18nT></span>'))).toHaveLength(1)
    expect(brokenIn(page('<span class="inline-flex gap-2"><I18nT keypath="k" tag="span"><template #day /></I18nT></span>'))).toEqual([])
    expect(brokenIn(page('<Button size="sm"><span>Back to <IdentifierText :value="n" /></span></Button>'))).toEqual([])
    expect(brokenIn(page('<p class="inline-flex"><span>Data through <DateText :value="d" /></span></p>'))).toEqual([])
    expect(brokenIn(page('<li class="flex gap-3"><DateText :value="d" /><span>words</span></li>'))).toEqual([])
    expect(brokenIn(page('<p class="flex-1">Data through <DateText :value="d" /></p>'))).toEqual([])
  })
})
