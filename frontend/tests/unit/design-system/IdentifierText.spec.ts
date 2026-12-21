import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { i18n } from '@/i18n'

/*
  An identifier reads left to right in either language. That the browser then draws it so is measured in a real one
  (docs/architecture/22-internationalization.md); the test DOM lays nothing out.
*/

afterEach(() => {
  i18n.global.locale.value = 'en'
})

function identifier(value: string, kind?: string | null) {
  return mount(IdentifierText, { props: { value, kind } }).element as HTMLElement
}

describe.each(['en', 'fa'] as const)('an identifier, %s', (language) => {
  it('is left to right, and apart from the words around it', () => {
    i18n.global.locale.value = language
    const element = identifier('9121234567', 'msisdn')
    expect(element.tagName).toBe('BDI')
    expect(element.getAttribute('dir')).toBe('ltr')
    expect(element.classList.contains('whitespace-nowrap')).toBe(true)
  })

  it('is grouped by its kind, however the kind is spelled, in Latin digits', () => {
    i18n.global.locale.value = language
    expect(identifier('9121234567', 'msisdn').textContent).toBe('0912 123 4567')
    expect(identifier('9121234567', 'Msisdn').textContent).toBe('0912 123 4567')
    expect(identifier('35123456789012', 'imei').textContent).toBe('35123456 789012')
    expect(identifier('35123456789012', 'Imei').textContent).toBe('35123456 789012')
  })

  it('is written as it is when it has no groups, or no kind', () => {
    i18n.global.locale.value = language
    expect(identifier('432110000000001', 'imsi').textContent).toBe('432110000000001')
    expect(identifier('9121234567').textContent).toBe('9121234567')
    expect(identifier('912*****10', null).textContent).toBe('912*****10')
    expect(identifier('4321100000…', 'imsi').textContent).toBe('4321100000…')
  })

  it('holds nothing but itself: no mark that would be copied with it', () => {
    i18n.global.locale.value = language
    expect(identifier('9121234567', 'msisdn').textContent).toMatch(/^[0-9 ]+$/)
  })
})
