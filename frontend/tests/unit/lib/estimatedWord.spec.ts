import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'
import articlesEn from '@/features/help/articles/en.json'
import articlesFa from '@/features/help/articles/fa.json'

// R27: "Estimated" is a word, in both languages. "~" may stand beside it, never instead of it, and neither may an
// abbreviation a reader has to expand.
function* texts(node: unknown, key = ''): Generator<[string, string]> {
  if (typeof node === 'string') yield [key, node]
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) yield* texts(v, key ? `${key}.${k}` : k)
}
const word = /estimat|تخمین/i

describe.each([['en', en, articlesEn], ['fa', fa, articlesFa]] as const)('estimated figures in %s', (_, words, articles) => {
  const all = [...texts(words), ...texts(articles, 'articles')]

  it('say the word, never "est." or "approx."', () => {
    expect(all.filter(([, text]) => /\b(est|approx)\./i.test(text)).map(([key]) => key)).toEqual([])
  })

  it('never let "~" before a figure stand for the word', () => {
    expect(all.filter(([, text]) => /~\s*[{\d۰-۹]/.test(text) && !word.test(text)).map(([key]) => key)).toEqual([])
  })
})

it('never writes "~" before a figure in a template', () => {
  const root = resolve(__dirname, '../../../src')
  const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.vue'))
  // A typical import's duration is "about" a time, not an estimated count, and is the one "~" a template may write.
  const found = files.flatMap((f) => readFileSync(join(root, f), 'utf8').split('\n')
    .filter((line) => /~\{\{/.test(line) && !line.includes('formatDuration')).map(() => f))
  expect(found).toEqual([])
})
