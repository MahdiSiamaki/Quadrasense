import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Toggle from '@/design-system/Toggle.vue'

it('gives the switch a larger target without enlarging the track', async () => {
  const view = mount(Toggle, { props: { label: 'Live', modelValue: false } })
  const target = view.get('[role=switch]')
  expect(target.classes()).toContain('h-[1.5rem]')
  expect(target.get('span').classes()).toContain('h-[1.25rem]')
  await target.trigger('click')
  expect(view.emitted('update:modelValue')).toEqual([[true]])
})
