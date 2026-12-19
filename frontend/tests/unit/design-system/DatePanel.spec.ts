import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { i18n } from '@/i18n'
import DatePanel from '@/design-system/DatePanel.vue'

afterEach(() => { i18n.global.locale.value = 'en' })
describe.each(['en', 'fa'] as const)('DatePanel %s', lang => {
  it('moves by sight and by the local week and keeps a single cursor across both months', async () => {
    i18n.global.locale.value = lang
    const w = mount(DatePanel, { attachTo: document.body, props: { from: '2026-10-06', months: 2 } })
    const key = async (k: string, shiftKey = false) => {
      await w.get('[data-day][tabindex="0"]').trigger('keydown', { key: k, shiftKey })
      await nextTick()
      expect(w.findAll('[data-day][tabindex="0"]')).toHaveLength(1)
      return document.activeElement?.getAttribute('data-day')
    }
    expect(await key(lang === 'fa' ? 'ArrowLeft' : 'ArrowRight')).toBe('2026-10-07')
    expect(await key(lang === 'fa' ? 'ArrowRight' : 'ArrowLeft')).toBe('2026-10-06')
    expect(await key('ArrowUp')).toBe('2026-09-29')
    expect(await key('ArrowDown')).toBe('2026-10-06')
    expect(await key('PageDown')).toBe(lang === 'fa' ? '2026-11-05' : '2026-11-06')
    expect(await key('PageUp')).toBe('2026-10-06')
    expect(await key('PageDown', true)).toBe('2027-10-06')
    expect(await key('PageUp', true)).toBe('2026-10-06')
    expect(await key('Home')).toBe(lang === 'fa' ? '2026-10-03' : '2026-10-05')
    const last = lang === 'fa' ? '2026-10-09' : '2026-10-11'
    expect(await key('End')).toBe(last)
    await key('Enter')
    expect(w.emitted('pick')).toEqual([[last]])
    w.unmount()
  })

  it('stops at both limits, tells why and skips months without a selectable day', async () => {
    i18n.global.locale.value = lang
    const w = mount(DatePanel, { props: { min: '2026-10-02', max: '2026-10-08', to: '2026-10-22' } })
    const next = w.get('[data-day="2026-10-09"]')
    expect(next.attributes('disabled')).toBeDefined()
    expect(next.attributes('aria-description')).toContain(lang === 'fa' ? 'آخرین' : 'latest')
    expect(w.get('[tabindex="0"]').attributes('data-day')).toBe('2026-10-08')
    await w.get('table').trigger('keydown', { key: 'PageUp' })
    expect(w.get('[tabindex="0"]').attributes('data-day')).toBe('2026-10-02')
    await w.findAll('button')[1]!.trigger('click')
    expect(w.find('table').exists()).toBe(false)
    expect(w.findAll('[data-month]:not([disabled])')).toHaveLength(1)
    await w.findAll('button')[1]!.trigger('click')
    expect(w.findAll('[data-year]:not([disabled])')).toHaveLength(1)
    w.unmount()
  })
})
