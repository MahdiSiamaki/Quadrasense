import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { expect, it } from 'vitest'
import Field from '@/design-system/Field.vue'

it('points the label and the active explanation at the native control', async () => {
  const view = mount(Field, {
    props: { label: 'Threshold', hint: 'Use a number' },
    slots: { default: ({ control }) => h('input', control) },
  })
  const input = view.get('input')
  expect(input.attributes('id')).toBeTruthy()
  expect(view.get('label').attributes('for')).toBe(input.attributes('id'))
  expect(view.get('p').attributes('id')).toBe(input.attributes('aria-describedby'))
  await view.setProps({ error: 'Too small' })
  expect(view.get('[role=alert]').attributes('id')).toBe(input.attributes('aria-describedby'))
  expect(input.attributes('aria-invalid')).toBe('true')
  expect(view.text()).not.toContain('Use a number')
  await view.setProps({ error: null, hint: undefined })
  expect(input.attributes('aria-describedby')).toBeUndefined()
  expect(input.attributes('aria-invalid')).toBeUndefined()
  await view.setProps({ controlId: 'actor' })
  expect(view.get('label').attributes('for')).toBe('actor')
  expect(input.attributes('id')).toBe('actor')
})
