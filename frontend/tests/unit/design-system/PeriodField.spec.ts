import { DOMWrapper, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { i18n } from '@/i18n'
import PeriodField from '@/design-system/PeriodField.vue'
import { recentDays } from '@/lib/periods'

afterEach(() => { i18n.global.locale.value = 'en' })
describe.each(['en', 'fa'] as const)('PeriodField %s', lang => {
  function field(times = false) {
    i18n.global.locale.value = lang
    const presets = [7, 30].map(n => recentDays(n, String(n), '2026-12-13'))
    const host = document.createElement('dialog')
    host.open = true
    document.body.appendChild(host)
    const view = mount(PeriodField, {
      attachTo: host,
      props: { presets, times, modelValue: presets[0]!.resolve(), max: '2026-12-13' },
    })
    return Object.assign(new DOMWrapper(host), {
      sent: () => view.emitted('update:modelValue'),
      dispose() { view.unmount(); host.remove() },
    })
  }
  it('starts on the ready period, moves by key, commits it immediately and returns focus', async () => {
    const w = field()
    const trigger = w.get('button')
    await trigger.trigger('click')
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(w.get('[data-period="7"]').element)
    expect(w.findAll('td[aria-selected="true"]')).toHaveLength(7)
    await w.get('[data-period="7"]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(w.get('[data-period="30"]').element)
    await w.get('[data-period="30"]').trigger('click')
    expect(w.sent()).toEqual([[{ preset: '30', from: '2026-11-14', to: '2026-12-13' }]])
    expect(document.activeElement).toBe(trigger.element)
    w.dispose()
  })

  it('bounds a reverse selection, cancels cleanly and applies the two dates together', async () => {
    const w = field()
    const trigger = w.get('button')
    await trigger.trigger('click')
    expect(w.get('[data-day="2026-12-14"]').attributes('disabled')).toBeDefined()
    await w.get('[data-day="2026-12-12"]').trigger('click')
    expect(w.find('[aria-pressed="true"]').exists()).toBe(false)
    expect(w.findAll('button').at(-1)!.attributes('disabled')).toBeDefined()
    await w.get('[data-day="2026-12-02"]').trigger('click')
    expect(w.sent()).toBeUndefined()
    await w.findAll('button').at(-2)!.trigger('click')
    expect(w.sent()).toBeUndefined()
    expect(document.activeElement).toBe(trigger.element)
    await trigger.trigger('click')
    await w.get('[data-day="2026-12-12"]').trigger('click')
    await w.get('[data-day="2026-12-02"]').trigger('click')
    await w.findAll('button').at(-1)!.trigger('click')
    expect(w.sent()).toEqual([[{ preset: '', from: '2026-12-02', to: '2026-12-12' }]])
    w.dispose()
  })

  it('reads both digit sets, rejects reversed times and dismisses only this panel on Escape', async () => {
    const w = field(true)
    const trigger = w.get('button')
    await trigger.trigger('click')
    const inputs = w.findAll('input')
    expect((inputs[0]!.element as HTMLInputElement).value).toBe(lang === 'fa' ? '۰۰:۰۰' : '00:00')
    await inputs[0]!.setValue('25:00')
    expect(w.find('[aria-pressed="true"]').exists()).toBe(false)
    expect(inputs[0]!.attributes('aria-invalid')).toBe('true')
    await inputs[0]!.trigger('keydown', { key: 'Escape' })
    expect(document.activeElement).toBe(trigger.element)
    expect(w.sent()).toBeUndefined()
    await trigger.trigger('click')
    for (let i = 0; i < 2; i++) await w.get('[data-day="2026-12-12"]').trigger('click')
    await w.findAll('input')[0]!.setValue('۱۸:۳۰')
    await w.findAll('input')[1]!.setValue('18:29')
    expect(w.findAll('button').at(-1)!.attributes('disabled')).toBeDefined()
    await w.findAll('input')[1]!.setValue('18:30')
    await w.findAll('button').at(-1)!.trigger('click')
    expect(w.sent()).toEqual([[{
      preset: '', from: '2026-12-12', to: '2026-12-12', start: '18:30', end: '18:30',
    }]])
    w.dispose()
  })
})
