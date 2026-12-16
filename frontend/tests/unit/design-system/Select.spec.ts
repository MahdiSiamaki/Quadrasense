import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Select from '@/design-system/Select.vue'

it('keeps option value types and sends label attributes to the native list', async () => {
  const view = mount(Select, {
    props: { modelValue: 25, options: [{ value: 25, label: '۲۵' }, { value: 50, label: '۵۰' }] },
    attrs: { id: 'rows', 'aria-describedby': 'hint' },
  })
  const list = view.get('select')
  expect(list.attributes('id')).toBe('rows')
  expect(list.attributes('aria-describedby')).toBe('hint')
  await view.setProps({ size: 'sm' })
  expect(list.attributes('data-size')).toBe('sm')
  await list.setValue('50')
  expect(view.emitted('update:modelValue')).toEqual([[50]])
})
