import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import type { CurrentUse } from '@/api/currentUse'
import CurrentUseCards from '@/features/lookup/CurrentUseCards.vue'
import { setLanguage } from '@/i18n'

/*
  Which handset a number is on, and what has changed about it (IM-08, NF-01). Every answer says how sure it is: a
  handset is named only when it is certain or likely, and what the data cannot say is said, never left as "no change".
*/
const current = (handset: Partial<CurrentUse['handset']> = {}, swap: Partial<CurrentUse['swap']> = {}): CurrentUse => ({
  asOf: '2026-10-31',
  handset: { certainty: 'certain', imeis: ['35004012123441', '35705938123441'], marketingName: 'Galaxy A54 5G', brand: 'Samsung', deviceType: 'Smartphone', since: '2026-08-14', active: 1, ...handset },
  swap: {
    simChanged: null, simSince: null, handsetChanged: '2026-08-14', previousHandset: 'Galaxy A12', togetherSince: '2026-08-14',
    ownerChange: 'none', daysWithoutSim: null, recent: false, recentDays: 7, ...swap,
  },
})
const draw = (use: CurrentUse, of: 'number' | 'sim' = 'number') => {
  const view = mount(CurrentUseCards, { props: { current: use, of } })
  const facts = Object.fromEntries(view.findAll('dt').map((dt) => [dt.text(), dt.element.nextElementSibling!.textContent!.trim().replace(/\s+/g, ' ')]))
  return { view, text: view.text(), facts, imeis: view.findAll('dd bdi').map((b) => b.text().replace(/\s/g, '')).filter((id) => /^\d{14}$/.test(id)) }
}

afterEach(() => setLanguage('en'))

describe('the current handset', () => {
  it('is named with both its IMEIs and the day it came, when it is the only one', () => {
    const { text, facts, imeis } = draw(current())
    expect(text).toContain('Certain')
    expect(text).toContain('Galaxy A54 5G')
    expect(text).toContain('It is the only active handset.')
    expect(facts['IMEIs']).toBeDefined()
    expect(imeis).toEqual(['35004012123441', '35705938123441'])
    expect(facts['Since']).toBe('Aug 14, 2026')
  })

  it('says how many others are active when it is only the likely one', () => {
    const { text } = draw(current({ certainty: 'likely', active: 3 }))
    expect(text).toContain('Likely')
    expect(text).toContain('3 handsets are active. This one arrived clearly later than the rest.')
  })

  it('names none when none is clearly in use, and claims nothing about its change either', () => {
    const { text, facts } = draw(current({ certainty: 'unclear', active: 4, marketingName: null, imeis: [], since: null }, { handsetChanged: null, previousHandset: null, togetherSince: null }))
    expect(text).toContain('Not clear')
    expect(text).toContain('4 handsets are active and none is clearly the one in use, so none is named.')
    expect(facts['IMEIs']).toBeUndefined()
    expect(facts['Handset changed']).toBe('The data cannot say')
    expect(facts['SIM and handset together since']).toBe('The data cannot say')
  })

  it('has a word for a handset that was there from the start, and for a model GSMA does not name', () => {
    const { text, facts } = draw(current({ since: null, marketingName: null }))
    expect(facts['Since']).toBe('Before the daily files began')
    expect(text).toContain('unknown device')
  })
})

describe('the swap check', () => {
  it('gives the day of each change and the handset before it', () => {
    const { text, facts } = draw(current({}, { simChanged: '2026-10-29', recent: true }))
    expect(facts['SIM changed']).toBe('Oct 29, 2026')
    expect(facts['Handset changed']).toMatch(/^Aug 14, 2026 ?from Galaxy A12$/)
    expect(text).toContain('New SIM or handset in the last 7 days')
    expect(text).toContain('As of Oct 31, 2026, the newest day in the data.')
  })

  // A handset that came days ago beside an older one is no change yet, so the badge must not say "changed" above two days in spring.
  it('warns of a handset that has just come beside the one in use, without calling it a change', () => {
    const { text, facts } = draw(current({ certainty: 'likely', active: 2 }, { handsetChanged: '2026-03-07', recent: true }))
    expect(facts['Handset changed']).toMatch(/^Mar 7, 2026/)
    expect(text).toContain('New SIM or handset in the last 7 days')
    expect(text).not.toContain('Changed in the last')
    expect(draw(current()).text).toContain('No new SIM or handset in the last 7 days')
  })

  it('tells "no change seen" from a SIM the data first saw later', () => {
    expect(draw(current()).facts['SIM changed']).toBe('No change seen')
    expect(draw(current({}, { simSince: '2026-05-02' })).facts['SIM changed']).toBe('First seen May 2, 2026')
  })

  it('says a number may have changed hands with the days that say so, or that it cannot be known', () => {
    expect(draw(current({}, { ownerChange: 'possible', daysWithoutSim: 41 })).facts['Did the number change hands?']).toBe('Possibly: 41 days without a SIM before this one')
    expect(draw(current({}, { ownerChange: 'unknown' })).facts['Did the number change hands?']).toBe('The data cannot say')
    expect(draw(current()).facts['Did the number change hands?']).toBe('No sign of it')
  })

  it('asks of a SIM when it came to its number, and never who holds the number', () => {
    const { facts } = draw(current({}, { simSince: '2026-05-02' }), 'sim')
    expect(facts['SIM came to its number']).toBe('May 2, 2026')
    expect(facts['Did the number change hands?']).toBeUndefined()
    expect(draw(current(), 'sim').facts['SIM came to its number']).toBe('Before the daily files began')
  })

  it.each(['certain', 'likely', 'unclear', 'none'] as const)('reads in Persian when the handset is %s, with identifiers in Latin digits', (certainty) => {
    setLanguage('fa')
    const named = certainty === 'certain' || certainty === 'likely'
    const { text, imeis } = draw(current({ certainty, active: 2, ...(named ? {} : { imeis: [], marketingName: null }) }))
    expect(text).not.toMatch(/currentUse\.|Certain|Likely|Not clear/)
    expect(imeis).toHaveLength(named ? 2 : 0)
  })
})
