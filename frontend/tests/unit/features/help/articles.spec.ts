import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/features/help/articles/en.json'
import fa from '@/features/help/articles/fa.json'
import catalogue from '@/i18n/locales/en.json'
import {
  TOPIC_PARTS,
  TOPICS,
  WIDGET_TYPES,
  isArticle,
  links,
  widgetArticle,
  type Article,
  type ArticleId,
  type Block,
} from '@/features/help/articles'
import { normalize, plain, search } from '@/features/help/articles/search'
import { CONTRACT } from '@/features/dashboard/registry/contract'
import { NAV_GROUPS } from '@/features/shell/navigation'

/*
  The Help Center's acceptance criteria (roadmap, W10), held: both languages say the same articles in the same parts;
  every topic has all five; every ? and every link leads to an article that exists; every module and every dashboard
  card has one; the Persian search finds a word however it is typed; and no explanation is left without its mark.
*/
const LANGS = { en, fa } as unknown as Record<'en' | 'fa', Record<ArticleId, Article>>
const ids = Object.keys(en) as ArticleId[]
const sources = {
  ...import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob('/src/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

function blocks(article: Article): Block[] {
  const parts = Object.values(article.parts ?? {}).flatMap((p) => (Array.isArray(p) ? p : [p as Block]))
  return [...parts, ...(article.sections ?? []).flatMap((s) => s.blocks)]
}
function strings(article: Article): string[] {
  const out = [article.title, article.short, ...(article.sections ?? []).map((s) => s.title)]
  for (const b of blocks(article)) {
    if (typeof b === 'string') out.push(b)
    else if ('list' in b) out.push(...b.list)
    else if ('steps' in b) out.push(...b.steps.flat())
    else if ('terms' in b) out.push(...b.terms.flat())
    else if ('table' in b) out.push(...b.table.head, ...b.table.rows.flat())
  }
  return out
}
/** What a block is, without its words: the two languages must agree on it. */
function shape(content: string | Block[]) {
  return (Array.isArray(content) ? content : [content]).map((b) =>
    typeof b === 'string' ? 'text'
    : 'list' in b ? `list ${b.list.length}`
    : 'steps' in b ? `steps ${b.steps.map((s) => (typeof s === 'string' ? 1 : s.length)).join(',')}`
    : 'terms' in b ? `terms ${b.terms.length}`
    : 'table' in b ? `table ${b.table.head.length}x${b.table.rows.length}`
    : 'code')
}
/** Words a reader sees in Persian prose: what is in `code`, a [[date]] or a link's address is an identifier, not prose. */
const prose = (s: string) => s.replace(/`[^`]*`|\[\[[^\]]*\]\]|\]\([^)]*\)/g, ' ').replace(/\*\*/g, '')

describe('the Help Center articles', () => {
  it('say the same articles in both languages, each in the same parts, built alike', () => {
    expect(Object.keys(fa).sort()).toEqual([...ids].sort())
    for (const id of ids) {
      const [a, b] = [LANGS.en[id], LANGS.fa[id]]
      expect(Object.keys(b.parts ?? {}).sort(), id).toEqual(Object.keys(a.parts ?? {}).sort())
      expect((b.sections ?? []).map((s) => s.id), id).toEqual((a.sections ?? []).map((s) => s.id))
      for (const [part, content] of Object.entries(a.parts ?? {})) {
        expect(shape(b.parts![part as keyof typeof b.parts]!), `${id}.${part}`).toEqual(shape(content))
      }
      for (const text of [a.title, a.short, b.title, b.short]) expect(text.trim(), id).not.toBe('')
    }
  })

  it('give every topic all five parts, with words in each, in both languages', () => {
    expect(TOPICS).toHaveLength(14)
    for (const { id } of TOPICS) {
      for (const lang of ['en', 'fa'] as const) {
        for (const part of TOPIC_PARTS) {
          const content = LANGS[lang][id].parts?.[part]
          const words = content === undefined ? '' : (Array.isArray(content) ? content : [content]).map(plain).join(' ')
          expect(words.trim(), `${lang}: ${id} has no "${part}"`).not.toBe('')
        }
      }
    }
  })

  it('hold every term and titled step as a pair, and every table row as wide as its head', () => {
    for (const lang of ['en', 'fa'] as const) {
      for (const id of ids) {
        for (const b of blocks(LANGS[lang][id])) {
          if (typeof b === 'string') continue
          if ('terms' in b) for (const pair of b.terms) expect(pair, `${lang} ${id}`).toHaveLength(2)
          if ('steps' in b) for (const step of b.steps) if (typeof step !== 'string') expect(step, `${lang} ${id}`).toHaveLength(2)
          if ('table' in b) for (const row of b.table.rows) expect(row, `${lang} ${id}`).toHaveLength(b.table.head.length)
        }
      }
    }
  })

  it('place every article under a topic, so its module lists it, and name only articles that exist', () => {
    expect(Object.keys(links).sort()).toEqual([...ids].sort())
    const topics = new Set<string>(TOPICS.map((t) => t.id))
    for (const id of ids) {
      expect(topics.has(links[id].topic), id).toBe(true)
      for (const next of links[id].related ?? []) expect(isArticle(next), `${id} → ${next}`).toBe(true)
    }
  })

  it('give every module of the sidebar a topic', () => {
    for (const item of NAV_GROUPS.flatMap((g) => g.items)) {
      expect(TOPICS.some((t) => links[t.id].page === item.to), item.to).toBe(true)
    }
  })

  it('give every dashboard card an article of its own', () => {
    expect([...WIDGET_TYPES].sort()).toEqual(Object.keys(CONTRACT.types).sort())
    for (const type of WIDGET_TYPES) expect(isArticle(widgetArticle(type)), type).toBe(true)
  })

  it('lead every ? and every link to an article that exists, at a part it has', () => {
    const named = Object.entries(sources).flatMap(([file, text]) =>
      [...text.matchAll(/(?<![\w:])article="([^"]+)"|:article="'([^']+)'"/g)].map((m) => ({ file, id: m[1] ?? m[2]! })),
    )
    expect(named.length).toBeGreaterThan(40)
    for (const { file, id } of named) expect(isArticle(id), `${file}: ${id}`).toBe(true)

    for (const lang of ['en', 'fa'] as const) {
      for (const id of ids) {
        for (const text of strings(LANGS[lang][id])) {
          for (const [, target, part] of text.matchAll(/\]\(\/help\/([^)#]+)(?:#([^)]+))?\)/g)) {
            if (target === 'api-reference') continue
            expect(isArticle(target), `${lang} ${id} → ${target}`).toBe(true)
            if (part) {
              const article = LANGS[lang][target as ArticleId]
              const anchors = [...Object.keys(article.parts ?? {}), ...(article.sections ?? []).map((s) => s.id)]
              expect(anchors, `${lang} ${id} → ${target}#${part}`).toContain(part)
            }
          }
        }
      }
    }
  })
})

describe('the Help Center search', () => {
  const found = (lang: 'en' | 'fa', query: string) => search(LANGS[lang], query).map((r) => r.id)

  it('finds "آستانه" with a half-space, a space or nothing, and written with Arabic letters', () => {
    expect(found('fa', 'آستانه')).toContain('threshold')
    for (const typed of ['آستانه‌ها', 'آستانه ها', 'آستانهها', 'استانة', 'أستانه‌ها']) {
      expect(found('fa', typed), typed).toContain('threshold')
    }
    expect(found('fa', 'ريسك')).toEqual(found('fa', 'ریسک'))
    expect(found('fa', 'ریسک')).toContain('risk')
  })

  it('matches a half-space, a space and nothing to one another, whichever the article wrote', () => {
    const forms = ['آستانه‌ها', 'آستانه ها', 'آستانهها']
    for (const written of forms) {
      const one = { only: { title: written, short: '', parts: {} } } as unknown as Parameters<typeof search>[0]
      for (const typed of forms) expect(search(one, typed).map((r) => r.id), `${written} / ${typed}`).toEqual(['only'])
    }
  })

  it('reads Persian, Arabic and Latin digits, and capital and small letters, as the same', () => {
    expect(normalize('۳۰ روز')).toBe(normalize('30 روز'))
    expect(normalize('٣٠ روز')).toBe(normalize('30 روز'))
    expect(found('fa', '۳۰ روز')).toEqual(found('fa', '30 روز'))
    expect(found('fa', '۳۰ روز').length).toBeGreaterThan(0)
    expect(found('en', 'THRESHOLD')).toContain('threshold')
  })

  it('finds every article by its own title, in both languages', () => {
    for (const lang of ['en', 'fa'] as const) {
      for (const id of ids) expect(found(lang, LANGS[lang][id].title), `${lang}: ${id}`).toContain(id)
    }
  })
})

describe('the Persian articles', () => {
  const persian = ids.flatMap((id) => strings(LANGS.fa[id]).map((text) => ({ id, text: prose(text) })))

  it('never open a line with a Latin word, nor put one right before a Persian comma, semicolon or colon', () => {
    // A right-to-left paragraph that starts with a Latin letter is laid out left to right; a Latin word before "،" draws
    // the comma on the wrong side of it.
    const wrong = persian.filter(({ text }) => /^\s*[A-Za-z]|[A-Za-z][A-Za-z0-9]*[،؛:]/.test(text))
    expect(wrong.map(({ id, text }) => `${id}: ${text.slice(0, 80)}`)).toEqual([])
  })

  it('write quantities in Persian digits, and identifiers only in Latin ones', () => {
    const latin = persian.filter(({ text }) => /(?<![A-Za-z0-9])[0-9]+(?![A-Za-z0-9])/.test(text))
    expect(latin.map(({ id, text }) => `${id}: ${text.slice(0, 80)}`)).toEqual([])
  })
})

describe('the register of explanations (R25)', () => {
  const register = readFileSync(resolve(__dirname, '../../../../../docs/design/help-texts.md'), 'utf8')
  const rows = new Map(
    [...register.matchAll(/^\| `([^`]+)` \| .* \| [^|]* \| ([^|]*) \|\r?$/gm)].map((m) => [m[1]!, m[2]!.trim()]),
  )
  function messages(node: unknown, prefix = ''): string[] {
    if (typeof node === 'string') return node.split(/\s+/).filter(Boolean).length >= 12 ? [prefix] : []
    return Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => messages(v, prefix ? `${prefix}.${k}` : k))
  }

  it('lists every message of twelve words or more, each with its mark', () => {
    expect(messages(catalogue).filter((key) => !rows.has(key))).toEqual([])
    expect([...rows].filter(([, mark]) => mark === '').map(([key]) => key)).toEqual([])
  })

  it('keeps no text it marks "stays" behind a click', () => {
    const behindAClick = Object.values(sources).flatMap((text) =>
      [...text.matchAll(/<(?:HelpTip|KpiCard|PageHeader)\b[^>]*?:(?:text|help)="t\('([^']+)'/g)].map((m) => m[1]!),
    )
    expect(behindAClick.length).toBeGreaterThan(10)
    expect(behindAClick.filter((key) => rows.get(key) === 'stays')).toEqual([])
  })
})
