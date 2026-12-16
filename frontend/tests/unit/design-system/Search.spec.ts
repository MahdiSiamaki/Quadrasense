import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Search from '@/design-system/Search.vue'

it('clears and retains focus on the first Escape, then lets the next one close the panel', async () => {
  const view = mount(Search, { attachTo: document.body, props: { modelValue: 'test' } })
  try {
    const input = view.get('[role=searchbox]').element
    const escape = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true }))
    expect(escape()).toBe(false)
    expect(view.emitted('update:modelValue')).toEqual([['']])
    expect(document.activeElement).toBe(input)
    await view.setProps({ modelValue: '' })
    expect(escape()).toBe(true)
    expect(view.find('button').exists()).toBe(false)
  } finally { view.unmount() }
})
