import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'

/*
  The message files (docs/architecture/22-internationalization.md). English is the source: Persian may
  lag behind it while translation is under way - a missing key shows its English - but it may never
  hold a key English does not, and a key both have must take the same values and the same plural
  forms, or a page would print a raw {placeholder} or the wrong count in one language only.
*/

type Messages = { [key: string]: string | Messages }

function flatten(messages: Messages, prefix = ''): Record<string, string> {
  return Object.entries(messages).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? { ...all, [path]: value } : { ...all, ...flatten(value, path) }
  }, {})
}

const english = flatten(en as Messages)
const persian = flatten(fa as Messages)

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
const forms = (text: string) => text.split('|').length

describe('the message files', () => {
  it('have no Persian key that English lacks', () => {
    expect(Object.keys(persian).filter((key) => !(key in english))).toEqual([])
  })

  it('take the same values in both languages', () => {
    const differ = Object.keys(persian)
      .filter((key) => key in english)
      .filter((key) => placeholders(english[key]!).join() !== placeholders(persian[key]!).join())
    expect(differ).toEqual([])
  })

  it('have the same plural forms in both languages', () => {
    const differ = Object.keys(persian)
      .filter((key) => key in english)
      .filter((key) => forms(english[key]!) !== forms(persian[key]!))
    expect(differ).toEqual([])
  })

  it('keeps the day and month of each fixed ISO date in both calendars in Persian prose', () => {
    // A range can share its year. The day and month of each end still have to be present.
    const calendars = ['persian', 'gregory'].map(calendar =>
      new Intl.DateTimeFormat('fa-IR', { calendar, timeZone: 'UTC', day: 'numeric', month: 'long' }),
    )
    for (const [key, text] of Object.entries(english)) {
      for (const [iso] of text.matchAll(/\b\d{4}-\d\d-\d\d\b/g)) {
        for (const calendar of calendars)
          expect.soft(persian[key], key).toContain(calendar.format(new Date(iso)))
      }
    }
  })

  it('leave no message empty', () => {
    expect(Object.entries({ ...english, ...persian }).filter(([, text]) => !text.trim())).toEqual([])
  })

  // The glossary's first rule: Persian letters, not their Arabic look-alikes (23-persian-glossary.md).
  it('write Persian with ی and ک, never Arabic ي and ك', () => {
    expect(Object.entries(persian).filter(([, text]) => /[يك]/.test(text)).map(([key]) => key)).toEqual([])
  })

  it('keep no {@} a linked message would swallow', () => {
    // vue-i18n reads "@:" and "@." as links to other messages; a literal @ must be written {'@'}.
    expect(Object.entries({ ...english, ...persian }).filter(([, text]) => /@[:.]/.test(text))).toEqual([])
  })
})
