import { expect, it, vi } from 'vitest'
import { h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import HeaderActions from '@/design-system/HeaderActions.vue'

it('moves the last action to More and returns it when there is room', async () => {
  let available = 165
  const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
  const trigger = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(28)
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 32))
  const choose = vi.fn()
  const view = mount(HeaderActions, {
    slots: { default: () => ['One', 'Two', 'Three'].map(label => h('button', { onClick: choose }, label)) },
  })
  try {
    await flushPromises()
    expect(view.findAll('[data-header-actions] > [data-header-item]').map(el => el.text())).toEqual(['One', 'Two'])
    const more = view.get('[aria-label="More actions"]')
    await more.trigger('click')
    const last = view.get('[data-header-item="2"] button')
    expect(last.text()).toBe('Three')
    await last.trigger('click')
    expect(choose).toHaveBeenCalledOnce()
    available = 220
    view.vm.$forceUpdate()
    await flushPromises()
    expect(view.findAll('[data-header-actions] > [data-header-item]')).toHaveLength(3)
  } finally {
    view.unmount()
    client.mockRestore()
    trigger.mockRestore()
    rect.mockRestore()
  }
})
