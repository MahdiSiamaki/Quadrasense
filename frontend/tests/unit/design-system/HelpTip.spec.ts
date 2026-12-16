import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import HelpTip from '@/design-system/HelpTip.vue'

it('opens only by activation and closes before its dialog on Escape', async () => {
  const parent = document.createElement('dialog')
  document.body.append(parent)
  parent.showModal()
  const view = mount(HelpTip, { attachTo: parent, props: { article: 'logs', label: 'Time', text: 'Elapsed time' } })
  try {
    const trigger = view.get('button')
    await trigger.trigger('pointerenter')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    await trigger.trigger('click')
    await flushPromises()
    const tip = parent.querySelector('[role=dialog]')!
    expect(tip.textContent).toContain('Elapsed time')
    expect(tip.querySelector('a')?.getAttribute('href')).toBe('/help/logs')
    expect(tip.querySelector('a')?.target).toBe('_blank')
    const escape = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })
    tip.dispatchEvent(escape)
    expect(escape.defaultPrevented).toBe(true)
    await flushPromises()
    expect(parent.open).toBe(true)
    expect(parent.querySelector('[role=dialog]')).toBeNull()
    expect(document.activeElement).toBe(trigger.element)
  } finally {
    view.unmount()
    parent.close()
    parent.remove()
  }
})
