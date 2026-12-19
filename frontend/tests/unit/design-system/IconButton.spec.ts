import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import IconButton from '@/design-system/IconButton.vue'

it('names the action and prevents another press while it is pending', async () => {
  const view = mount(IconButton, { props: { icon: 'refresh', label: 'Refresh', size: 24 } })
  expect(view.attributes('aria-label')).toBe('Refresh')
  expect(view.attributes('type')).toBe('button')
  expect(view.classes()).toContain('size-[1.5rem]')
  await view.setProps({ pending: true })
  expect(view.attributes('disabled')).toBeDefined()
  expect(view.attributes('aria-busy')).toBe('true')
})
