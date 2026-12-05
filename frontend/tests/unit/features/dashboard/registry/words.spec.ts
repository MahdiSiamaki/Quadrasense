import { afterEach, describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import { i18n } from '@/i18n'
import { matchesSearch } from '@/lib/search'
import { allWidgets, catalogEntries, getWidget } from '@/features/dashboard/registry'
import { CONTRACT } from '@/features/dashboard/registry/contract'
import {
  cardTitle,
  changeWords,
  groupName,
  listed,
  problemWords,
  standardTitle,
  storedTitle,
  titleInEveryLanguage,
  typeName,
} from '@/features/dashboard/registry/words'
import { TEMPLATES, templateName, templateSearchText } from '@/features/dashboard/templates'

/*
  A dashboard is stored once and read in either language (ADR-033, Decision 10). What the product named - a type, a
  group, a template, the title a template or a preset gives a card - is stored in English and put into words where it
  is read; what a person typed is shown as typed. A title a template uses that has no Persian would stay English on a
  Persian page, so every one of them is checked here, not a sample.
*/

const PERSIAN_START = /^[\u0600-\u06ff]/
const read = (text: string) => text.replace(/[\u2066-\u2069]/g, '')

function inPersian<T>(run: () => T): T {
  i18n.global.locale.value = 'fa'
  try {
    return run()
  } finally {
    i18n.global.locale.value = 'en'
  }
}

afterEach(() => {
  i18n.global.locale.value = 'en'
})

/** Every title the product gives a card: the presets' names and titles, and each template's cards. */
const productTitles = [
  ...new Set([
    ...allWidgets().flatMap((w) => (w.presets ?? []).flatMap((p) => [p.name, ...(p.title ? [p.title] : [])])),
    ...TEMPLATES.flatMap((t) => t.definition.widgets.flatMap((w) => (w.title ? [w.title] : []))),
  ]),
]

describe('the names the product gives', () => {
  it('names every widget type in both languages', () => {
    for (const type of Object.keys(CONTRACT.types)) {
      const english = typeName(type)
      const persian = inPersian(() => typeName(type))
      expect(english, type).not.toBe(type)
      expect(persian, type).not.toBe(english)
      expect(persian, type).toMatch(PERSIAN_START)
    }
  })

  it("calls a type this build does not know by its code, in either language", () => {
    expect(typeName('traffic.volume')).toBe('traffic.volume')
    expect(inPersian(() => typeName('traffic.volume'))).toBe('traffic.volume')
  })

  it("reads a definition's name in the language of the moment", () => {
    const top = getWidget('device.top')!
    expect(top.name).toBe('Top values')
    expect(inPersian(() => top.name)).toBe(inPersian(() => typeName('device.top')))
  })

  it('names the groups as the contract does in English, and in Persian too', () => {
    for (const group of CONTRACT.groups) {
      expect(groupName(group.id)).toBe(group.name)
      expect(inPersian(() => groupName(group.id)), group.id).toMatch(PERSIAN_START)
    }
  })

  it('names each template in both languages, with its stored English name as the English', () => {
    for (const template of TEMPLATES) {
      expect(templateName(template)).toBe(template.name)
      expect(en.dashboard.templates[template.words].name).toBe(template.name)
      expect(inPersian(() => templateName(template)), template.key).toMatch(PERSIAN_START)
    }
  })

  it('finds a template by its name in either language, whichever is being read', () => {
    for (const template of TEMPLATES) {
      const persian = inPersian(() => templateName(template))
      expect(matchesSearch(template.name, templateSearchText(template))).toBe(true)
      expect(matchesSearch(persian, templateSearchText(template))).toBe(true)
    }
  })
})

describe('the titles a card is given', () => {
  it(`has Persian for every title a template or a preset gives (${productTitles.length} of them)`, () => {
    expect(productTitles.length).toBeGreaterThan(40)
    for (const title of productTitles) {
      expect(standardTitle(title), title).toBe(title)
      const persian = inPersian(() => standardTitle(title))
      expect(persian, title).not.toBe(title)
      expect(persian, title).toMatch(PERSIAN_START)
    }
  })

  it('stores a title shown in either language under its one English name', () => {
    for (const title of productTitles) {
      expect(storedTitle(standardTitle(title))).toBe(title)
      expect(inPersian(() => storedTitle(standardTitle(title))), title).toBe(title)
    }
  })

  it('keeps what a person typed as typed, in either language', () => {
    expect(storedTitle('  Night shift view ')).toBe('Night shift view')
    expect(inPersian(() => standardTitle('My vendors'))).toBe('My vendors')
    expect(inPersian(() => storedTitle('فروشندگان من'))).toBe('فروشندگان من')
  })

  it("calls a card by its own title, or by its type's name when it has none", () => {
    expect(cardTitle({ type: 'device.top', title: null })).toBe('Top values')
    expect(cardTitle({ type: 'device.top', title: 'Top vendors' })).toBe('Top vendors')
    expect(cardTitle({ type: 'device.top', title: 'My vendors' })).toBe('My vendors')
    inPersian(() => {
      expect(cardTitle({ type: 'device.top', title: null })).toBe(typeName('device.top'))
      expect(cardTitle({ type: 'device.top', title: 'Top vendors' })).toBe(standardTitle('Top vendors'))
      expect(cardTitle({ type: 'device.top', title: 'My vendors' })).toBe('My vendors')
    })
  })

  it('offers a title for a search in every language', () => {
    const both = titleInEveryLanguage('Top vendors')
    expect(both).toContain('Top vendors')
    expect(both).toContain(inPersian(() => standardTitle('Top vendors')))
    expect(titleInEveryLanguage('My vendors')).toBe('My vendors')
  })
})

describe('the catalogue', () => {
  const entries = catalogEntries()

  it('finds every entry by the name it shows, in either language, typed in either', () => {
    for (const entry of entries) {
      const english = entry.name
      const persian = inPersian(() => entry.name)
      expect(persian, entry.key).not.toBe(english)
      expect(matchesSearch(english, entry.searchText), entry.key).toBe(true)
      expect(matchesSearch(persian, entry.searchText), entry.key).toBe(true)
    }
  })

  it("finds an entry by its group's name in either language", () => {
    for (const entry of entries) {
      expect(matchesSearch(groupName(entry.group), entry.searchText), entry.key).toBe(true)
      expect(matchesSearch(inPersian(() => groupName(entry.group)), entry.searchText), entry.key).toBe(true)
    }
  })
})

describe('what the dashboard says is wrong', () => {
  it('writes the figures of a problem in the reader\'s digits', () => {
    expect(problemWords({ reason: 'atMost', values: { n: 1_000_000 } })).toBe('At most 1,000,000.')
    expect(inPersian(() => problemWords({ reason: 'atMost', values: { n: 1_000_000 } }))).toBe('حداکثر ۱٬۰۰۰٬۰۰۰.')
  })

  it('names what Undo and Redo would undo; an added card by what it is called', () => {
    expect(changeWords({ kind: 'remove' })).toBe('Remove widget')
    expect(changeWords({ kind: 'add', type: 'device.top', title: null })).toBe('Add Top values')
    expect(changeWords({ kind: 'add', type: 'device.top', title: 'My vendors' })).toBe('Add My vendors')
    inPersian(() => {
      expect(changeWords({ kind: 'remove' })).toBe('حذف ابزارک')
      const added = changeWords({ kind: 'add', type: 'device.top', title: 'My vendors' })
      // The name keeps its own direction inside the Persian sentence.
      expect(added).toContain('\u2068My vendors\u2069')
      expect(read(added)).toBe('افزودن My vendors')
    })
  })

  it('lists names with the separator of the language, each in its own direction', () => {
    expect(listed(['risk.view', 'lookup.imsi'])).toBe('risk.view, lookup.imsi')
    expect(inPersian(() => listed(['risk.view', 'lookup.imsi']))).toBe('\u2068risk.view\u2069، \u2068lookup.imsi\u2069')
  })
})
