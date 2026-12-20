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

it('positions the first tip opened on the page even when its teleport target stays the body', async () => {
  const view = mount(HelpTip, { attachTo: document.body, props: { article: 'logs', label: 'Time', text: 'Elapsed time' } })
  try {
    // A real first press happens after the mounting task has finished.
    await flushPromises()
    view.get('button').element.click()
    await flushPromises()
    const tip = document.querySelector<HTMLElement>('[role=dialog][aria-label=Time]')!
    expect(tip.style.visibility).not.toBe('hidden')
    expect(tip.style.insetBlockStart).toBeTruthy()
    // Every tip leads to its article (W10), so focus moves into the tip, onto that way out.
    expect(tip.contains(document.activeElement)).toBe(true)
    expect(document.activeElement?.tagName).toBe('BUTTON')
  } finally { view.unmount() }
})

it('leads to the part of the article it names, in a new tab from inside a dialog', async () => {
  const parent = document.createElement('dialog')
  document.body.append(parent)
  parent.showModal()
  const view = mount(HelpTip, { attachTo: parent, props: { article: 'threshold', part: 'how', label: 'Threshold', text: 'Where a count enters the list' } })
  try {
    await view.get('button').trigger('click')
    await flushPromises()
    expect(parent.querySelector('[role=dialog] a')?.getAttribute('href')).toBe('/help/threshold#how')
  } finally {
    view.unmount()
    parent.close()
    parent.remove()
  }
})
