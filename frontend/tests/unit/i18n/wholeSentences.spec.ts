import { describe, expect, it } from 'vitest'
import { parse } from 'vue/compiler-sfc'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'

const templates = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

// Check each plural choice independently. A dash in the Lifecycle key is itself the
// subject of a sentence explaining a table symbol. Operators and units are labels.
function fragment(value: string) {
  return value !== value.trim() || value.split(/\s*\|\s*/).some(part =>
    !part || /^[,.:;·،؛)؟!?–-]|^[—](?! means )|[,(·،؛]$|\(s\)/.test(part)
    || /^(?:of|whose|which|so that|and then|,? for the)\s/.test(part)
    || /(?:^|\s)(?:the|a|an|but|whose|your|its|until|was|have|which|that the|به دست|که|چون|یا|این|را)$/i.test(part)
    || /\s(?:and|or|و)$/.test(part)
    || /\b(?:waiting since|first seen between|more than the|last used|last named|issued by|will be|appears in)$/i.test(part)
    || /^(?:by|of|has|does not have|until|is|s are|or|whose import|توسط|به دست)$/.test(part),
  )
}

interface Node {
  type: number
  tag?: string
  loc: { source: string; start: { line: number } }
  props?: Array<{ type: number; name: string; value?: { content: string } }>
  children?: Node[]
}

const call = /\b(?:t|\$t)\(\s*['"]([\w.]+)['"]/g
const inline = new Set(['span', 'bdi', 'em', 'strong', 'small', 'code', 'a', 'RouterLink', 'time'])
const words = (key: string) => key.split('.').reduce<unknown>((a, k) =>
  a && typeof a === 'object' ? (a as Record<string, unknown>)[k] : undefined, en)

function adjacent(source: string) {
  const found: string[] = []
  function visit(parent: Node) {
    let previous = ''
    for (const child of parent.children ?? []) {
      if (child.type === 3) continue // A comment cannot separate words.
      if (child.type === 2) {
        if (child.loc.source.trim()) previous = ''
        continue
      }
      if (child.type === 1) visit(child)
      if (child.type === 1 && child.tag === 'I18nT') {
        previous = ''
        continue
      }

      // Separate controls, legend entries, conditional branches and the extra
      // name of a link for screen readers do not form one run of prose.
      if (child.type === 1 && (!inline.has(child.tag ?? '') ||
        child.props?.some(p => ['if', 'else', 'else-if', 'for', 'slot', 'aria-hidden'].includes(p.name)
          || (p.name === 'class' && /\b(?:sr-only|flex|block|grid)\b/.test(p.value?.content ?? '')))
        || child.children?.some(c => c.type === 1 || (c.type === 2 && c.loc.source.trim())))) {
        if (!['DateText', 'IdentifierText'].includes(child.tag ?? '')) previous = ''
        continue
      }
      const expression = child.type === 5 ? child.loc.source : child.children?.find(c => c.type === 5)?.loc.source
      if (!expression) continue
      const keys = [...expression.matchAll(call)].map(m => m[1]!)
      if (!keys.length) continue // An intervening count is a value, not a sentence boundary.
      const current = keys[0]!
      if (previous && (previous.startsWith('screens.') || current.startsWith('screens.'))
        && !/[.!?؟…:]$/.test(String(words(previous))) && !/^\(.*\)$/.test(String(words(current)))) {
        found.push(child.loc.start.line + ' ' + previous + ' + ' + current)
      }
      previous = keys[keys.length - 1]!
    }
  }
  const ast = parse(source).descriptor.template?.ast
  if (ast) visit(ast as unknown as Node)
  return found
}

describe('whole sentences', () => {
  it('leaves no unfinished screen message in either catalogue', () => {
    const pieces: string[] = []
    for (const [language, catalogue] of Object.entries({ en, fa })) {
      for (const [area, messages] of Object.entries(catalogue.screens)) {
        for (const [key, value] of Object.entries(messages)) {
          if (fragment(value)) pieces.push([language, area, key].join('.') + ' ' + value)
        }
      }
    }
    expect(pieces).toEqual([])
  })

  it('keeps a sentence in one message even around an inline value', () => {
    const pieces = Object.entries(templates).flatMap(([file, source]) =>
      adjacent(source).map(detail => file + ':' + detail),
    )
    expect(pieces).toEqual([])
  })
})
