import { parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import baseline from './sharedParts.baseline.json'

const pages = import.meta.glob('/src/features/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

interface Node {
  type: number
  tag?: string
  props?: { name: string; arg?: { content?: string }; value?: { content?: string } }[]
  children?: Node[]
}

// Count native elements in the template, including nested branches. A Vue part's title prop
// names a card or a dialog and is not the browser tooltip on a native element.
function counts(source: string) {
  const found: Record<string, number> = {}
  function count(kind: string) { found[kind] = (found[kind] ?? 0) + 1 }
  function visit(node: Node) {
    const tag = node.tag ?? ''
    if (node.type === 1 && /^[a-z]/.test(tag)) {
      const attr = (name: string) => node.props?.find(p => p.name === name || p.arg?.content === name)
      const value = (name: string) => attr(name)?.value?.content ?? ''
      if (tag === 'select') count('lists')
      if (tag === 'input' || tag === 'textarea') count(value('type') === 'checkbox' ? 'checkboxes' : 'fields')
      if (tag === 'button') count('buttons')
      if (tag === 'h1') count('pageNames')
      if (tag === 'table') count('tables')
      if (tag === 'label') count('labels')
      if (/^(alert|status)$/.test(value('role'))) count('banners')
      if (tag === 'span' && /\brounded-full\b/.test(value('class')) && node.children?.length) count('badges')
      if (attr('title')) count('titles')
    }
    node.children?.forEach(visit)
  }
  const template = parse(source).descriptor.template
  if (template?.ast) visit(template.ast as unknown as Node)
  return found
}

const actual = Object.fromEntries(Object.entries(pages)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([file, source]) => [file, counts(source)] as const)
  .filter(([, values]) => Object.keys(values).length))

describe('shared parts on product pages', () => {
  it('does not reintroduce a native control or a hand-written page part in any file', () => {
    // Drop a count from the checked-in file whenever the last copy goes away.
    expect(actual).toEqual(baseline)
  })
})
