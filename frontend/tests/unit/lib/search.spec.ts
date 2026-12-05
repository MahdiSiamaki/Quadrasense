import { describe, expect, it } from 'vitest'
import { matchesSearch } from '@/lib/search'

/*
  A list searched in the browser, in either language. Persian is typed with an Arabic keyboard's letters as often as
  with a Persian one's, with Persian, Arabic or Latin digits, and with or without the joiner inside a compound: each
  way finds what is written the other way.
*/
describe('searching a list', () => {
  it('finds every word typed, in any order and either case', () => {
    expect(matchesSearch('swap sim', 'SIM swap evidence')).toBe(true)
    expect(matchesSearch('SIM SWAP', 'sim swap')).toBe(true)
    expect(matchesSearch('sim vendor', 'SIM swap evidence')).toBe(false)
    expect(matchesSearch('swaps', 'SIM swap evidence')).toBe(false)
  })

  it('finds everything when nothing is typed', () => {
    expect(matchesSearch('', 'anything')).toBe(true)
    expect(matchesSearch('   ', 'anything')).toBe(true)
  })

  it('looks in every text it is given', () => {
    expect(matchesSearch('night sam', 'Night shift', 'Sam Rivers')).toBe(true)
  })

  it("takes an Arabic keyboard's ي, ى and ك for the Persian ی and ک, either way round", () => {
    expect(matchesSearch('كيفيت', 'کیفیت داده')).toBe(true)
    expect(matchesSearch('کیفیت', 'كيفيت داده')).toBe(true)
    expect(matchesSearch('مصطفى', 'مصطفی')).toBe(true)
  })

  it('takes Persian, Arabic and Latin digits for one another', () => {
    expect(matchesSearch('۳۰', 'Last 30 days')).toBe(true)
    expect(matchesSearch('30', '۳۰ روز آخر')).toBe(true)
    expect(matchesSearch('٣٠', 'Last 30 days')).toBe(true)
  })

  it('finds a compound typed with its joiner or without it, and its parts typed apart', () => {
    const joiner = '\u200c'
    const written = `داشبورد${joiner}های من`
    expect(matchesSearch('داشبوردهای', written)).toBe(true)
    expect(matchesSearch(`داشبورد${joiner}های`, 'داشبوردهای من')).toBe(true)
    expect(matchesSearch('داشبورد های', written)).toBe(true)
  })

  it('reads past the marks that keep a name in its own direction', () => {
    expect(matchesSearch('samsung', '\u2068Samsung\u2069 فروشنده')).toBe(true)
    expect(matchesSearch('samsung', '\u200fSamsung\u200e')).toBe(true)
  })
})
