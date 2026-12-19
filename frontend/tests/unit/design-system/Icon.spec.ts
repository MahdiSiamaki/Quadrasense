import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Icon from '@/design-system/Icon.vue'

it('mirrors a direction but leaves a clock alone', async () => {
  const view = mount(Icon, { props: { name: 'next', size: 14 } })
  expect(view.attributes('aria-hidden')).toBe('true')
  expect(view.attributes('width')).toBe('14')
  expect(view.classes()).toContain('rtl:-scale-x-100')
  await view.setProps({ name: 'clock' })
  expect(view.classes()).not.toContain('rtl:-scale-x-100')
  expect(view.get('path').attributes('d')).toBeTruthy()
})
