import type { Article, ArticleId, Block } from './index'

/**
 * The Help Center's search (W10, item 5). What a person types and what an article says are both brought to one form
 * first, so that these are the same: Persian and Arabic letters (ی ي ى, ک ك, ه ة ۀ, ا آ أ إ), Persian, Arabic and Latin
 * digits, a half-space, a space and nothing, and capital and small letters. Diacritics and the tatweel are dropped.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[يى\u0626]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ؤ/g, 'و')
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u200B-\u200F\u2066-\u2069\u061C]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** The same text with no space at all: a half-space, a space and nothing match one another. */
const joined = (text: string) => normalize(text).replace(/ /g, '')

/** A block's plain words, without the marks a paragraph may hold. */
export function plain(block: Block): string {
  if (typeof block === 'string') return block.replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  if ('list' in block) return block.list.map(plain).join(' ')
  if ('steps' in block) return block.steps.map((s) => (typeof s === 'string' ? plain(s) : s.map(plain).join(' '))).join(' ')
  if ('terms' in block) return block.terms.map((pair) => pair.map(plain).join(' ')).join(' ')
  if ('table' in block) return [...block.table.head, ...block.table.rows.flat()].map(plain).join(' ')
  return block.code
}

/** Every passage of an article, with the part or section it stands in. */
export function passages(article: Article): Array<{ part: string | null; text: string }> {
  const blocks = (value: string | Block[]) => (typeof value === 'string' ? [value] : value)
  return [
    { part: null, text: `${article.title} ${article.short}` },
    ...Object.entries(article.parts ?? {}).flatMap(([part, value]) => blocks(value!).map((b) => ({ part, text: plain(b) }))),
    ...(article.sections ?? []).flatMap((s) => [s.title, ...s.blocks.map(plain)].map((text) => ({ part: s.id, text }))),
  ]
}

export interface Found {
  id: ArticleId
  /** The part or section the words were found in, or null when the title or summary holds them. */
  part: string | null
  /** The passage, for the list of results. */
  text: string
  score: number
}

/**
 * The articles that hold every word typed, best first: in the title before the summary, the summary before the parts, and
 * the whole phrase before scattered words. One result per article, at the first passage that holds them all.
 */
export function search(articles: Record<ArticleId, Article>, query: string): Found[] {
  const words = normalize(query).split(' ').filter(Boolean)
  if (!words.length) return []
  const phrase = words.join('')
  const results: Found[] = []
  for (const [id, article] of Object.entries(articles) as Array<[ArticleId, Article]>) {
    const title = joined(article.title)
    let best: Found | null = null
    for (const passage of passages(article)) {
      const text = joined(passage.text)
      if (!words.every((word) => text.includes(word))) continue
      const score = (passage.part === null ? 4 : 1) + (text.includes(phrase) ? 2 : 0) + (words.every((w) => title.includes(w)) ? 8 : 0)
      if (!best || score > best.score) best = { id, part: passage.part, text: passage.text, score }
    }
    if (best) results.push(best)
  }
  return results.sort((a, b) => b.score - a.score)
}
