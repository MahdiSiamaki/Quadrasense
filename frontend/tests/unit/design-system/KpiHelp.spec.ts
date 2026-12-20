import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import KpiCard from '@/design-system/KpiCard.vue'
import { i18n } from '@/i18n'

it.each([
  ['en', 'Exact: 125,939,523'],
  ['fa', 'دقیق: ۱۲۵٬۹۳۹٬۵۲۳'],
] as const)('gives the exact figure in the %s tip', async (language, exact) => {
  const prior = i18n.global.locale.value
  i18n.global.locale.value = language
  const view = mount(KpiCard, { attachTo: document.body, props: { label: 'SIM', value: 125_939_523, definition: 'SIM', article: 'metric-kpi' } })
  try {
    expect(view.attributes('title')).toBeUndefined()
    await view.get('button').trigger('click')
    await flushPromises()
    expect(document.querySelector('[role=dialog] p + p')?.textContent).toBe('SIM\n' + exact)
  } finally {
    view.unmount()
    i18n.global.locale.value = prior
  }
})
