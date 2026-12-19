import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Checkbox from '@/design-system/Checkbox.vue'

it('keeps a native check box and its visible label in the same target', async () => {
  const view = mount(Checkbox, { props: { modelValue: false, label: 'Slow' } })
  const input = view.get('label input[type=checkbox]')
  expect(view.text()).toContain('Slow')
  await input.setValue(true)
  expect(view.emitted('update:modelValue')).toEqual([[true]])
  await view.setProps({ disabled: true })
  expect(input.attributes('disabled')).toBeDefined()
})
