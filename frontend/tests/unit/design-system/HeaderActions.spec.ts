import { expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import HeaderActions from '@/design-system/HeaderActions.vue'

/** As laid out, every button is 60 wide and the menu's own 28. */
const layOut = () => vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
  return this.matches('[data-header-item]') ? 60 : 28
})

it('moves the last action to More and returns it when there is room', async () => {
  let available = 165
  const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available)
  const trigger = layOut()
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

it('preserves command order and removes old actions when switching to edit mode', async () => {
  const available = ref(220)
  const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => available.value)
  const trigger = layOut()
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 60, 32))
  const labels = ref(['Edit', 'Share', 'Export', 'More'])
  const view = mount(HeaderActions, {
    slots: { default: () => labels.value.map((word, i) => h('button', { key: i === 1 ? 2 : undefined }, word)) },
  })
  try {
    await flushPromises()
    available.value = 120
    view.vm.$forceUpdate()
    await flushPromises()
    const commands = () => view.findAll('[data-header-item]').map(el => el.text())
    expect(commands()).toEqual(labels.value)
    labels.value = ['Add', 'Undo', 'Redo', 'More', 'Cancel', 'Save']
    await flushPromises()
    expect(commands()).toEqual(labels.value)
  } finally {
    view.unmount()
    client.mockRestore()
    trigger.mockRestore()
    rect.mockRestore()
  }
})

it('settles at once while the menu is still drawn smaller than the row', async () => {
  // The menu appears at 97% of its size. The third button measured 58 in it and 60 outside, so it fitted in turns.
  const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(178)
  const trigger = layOut()
  const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, 0, this.closest('[data-header-more]') ? 58 : 60, 32)
  })
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const view = mount(HeaderActions, { slots: { default: () => ['One', 'Two', 'Three'].map(label => h('button', label)) } })
  try {
    await flushPromises()
    expect(warn).not.toHaveBeenCalled()
    expect(view.findAll('[data-header-actions] > [data-header-item]').map(el => el.text())).toEqual(['One', 'Two'])
  } finally {
    view.unmount()
    for (const spy of [client, trigger, rect, warn]) spy.mockRestore()
  }
})
