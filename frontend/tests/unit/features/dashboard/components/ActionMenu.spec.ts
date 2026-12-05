import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ActionMenu from '@/features/dashboard/components/ActionMenu.vue'

/*
  The card menu is positioned against the viewport, so a card that scrolls its own body cannot clip
  it: a twelve-item edit menu in a three-row KPI card was cut off inside the card.
*/
const items = Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, label: `Action ${i}` }))

function rect(top: number, bottom: number, left = 600, right = 628): DOMRect {
  return { top, bottom, left, right, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) } as DOMRect
}

describe('the action menu', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens below its trigger in fixed position, out of reach of any clipping card', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(100, 128))
    const wrapper = mount(ActionMenu, { props: { label: 'Actions for KPI', items }, attachTo: document.body })
    await wrapper.get('button[aria-expanded]').trigger('click')
    await nextTick()

    const panel = wrapper.get('[id]:not(button)')
    expect(panel.classes()).toContain('fixed')
    expect(panel.attributes('style')).toContain('top: 132px')
    wrapper.unmount()
  })

  it('opens above its trigger when only the space above fits it', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(window.innerHeight - 40, window.innerHeight - 12))
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400)
    const wrapper = mount(ActionMenu, { props: { label: 'Actions for KPI', items }, attachTo: document.body })
    await wrapper.get('button[aria-expanded]').trigger('click')
    await nextTick()
    await nextTick()

    const style = wrapper.get('[id]:not(button)').attributes('style') ?? ''
    expect(style).toContain('bottom:')
    expect(style).not.toContain('top:')
    wrapper.unmount()
  })

  it('draws no rule above its first item', async () => {
    // The More menu of somebody who may not create dashboards starts with Rename, which groups itself from the
    // items above it when there are any: alone at the top, its rule was a line along the panel's edge.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(100, 128))
    const grouped = [
      { key: 'rename', label: 'Rename', separated: true },
      { key: 'default', label: 'Open this at /' },
      { key: 'delete', label: 'Delete', separated: true },
    ]
    const wrapper = mount(ActionMenu, { props: { label: 'More', items: grouped }, attachTo: document.body })
    await wrapper.get('button[aria-expanded]').trigger('click')
    await nextTick()

    const panel = wrapper.get('[id]:not(button)')
    expect(panel.findAll('[role="separator"]')).toHaveLength(1)
    expect(panel.element.firstElementChild?.getAttribute('role')).not.toBe('separator')
    wrapper.unmount()
  })

  it('closes when the page scrolls, rather than float away from its trigger', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect(100, 128))
    const wrapper = mount(ActionMenu, { props: { label: 'Actions for KPI', items }, attachTo: document.body })
    await wrapper.get('button[aria-expanded]').trigger('click')
    expect(wrapper.find('[id]:not(button)').exists()).toBe(true)

    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(wrapper.find('[id]:not(button)').exists()).toBe(false)
    wrapper.unmount()
  })

  describe('the side it opens to', () => {
    afterEach(() => {
      document.documentElement.removeAttribute('style')
      Reflect.deleteProperty(document.documentElement, 'clientWidth')
    })

    async function opened(align: 'start' | 'end' | undefined, trigger = rect(100, 128, 600, 628)) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(trigger)
      const wrapper = mount(ActionMenu, { props: { label: 'Actions for KPI', items, align }, attachTo: document.body })
      await wrapper.get('button[aria-expanded]').trigger('click')
      await nextTick()
      const panel = wrapper.get('[id]:not(button)')
      return { style: panel.attributes('style') ?? '', classes: panel.classes(), wrapper }
    }

    it("ends with its trigger's right edge on a page read from the left", async () => {
      // The page's width without its scrollbar: a menu measured against the window would hide under the bar.
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
      const { style, classes, wrapper } = await opened(undefined)
      expect(style).toContain('right: 372px')
      expect(style).not.toContain('left:')
      expect(classes).toContain('origin-top-right')
      wrapper.unmount()
    })

    it("ends with its trigger's left edge on a Persian page, where the end is on the left", async () => {
      // What the page's dir="rtl" computes to; the test DOM does not derive it from the attribute.
      document.documentElement.style.direction = 'rtl'
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
      const { style, classes, wrapper } = await opened(undefined)
      expect(style).toContain('left: 600px')
      expect(style).not.toContain('right:')
      expect(classes).toContain('origin-top-left')
      wrapper.unmount()
    })

    it('starts where its trigger starts: the right edge of a Persian page', async () => {
      document.documentElement.style.direction = 'rtl'
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 })
      const { style, classes, wrapper } = await opened('start')
      expect(style).toContain('right: 372px')
      expect(classes).toContain('origin-top-right')
      wrapper.unmount()
    })

    describe("on a phone, where its own side has no room", () => {
      // A phone's width, and a panel as wide as the More menu draws.
      beforeEach(() => {
        Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 390 })
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(192)
      })

      it('opens to the right of a button at the left edge, not past the window', async () => {
        const { style, classes, wrapper } = await opened(undefined, rect(100, 128, 20, 48))
        expect(style).toContain('left: 20px')
        expect(style).not.toContain('right:')
        expect(classes).toContain('origin-top-left')
        wrapper.unmount()
      })

      it('opens to the left of a button at the right edge of a Persian page', async () => {
        document.documentElement.style.direction = 'rtl'
        const { style, classes, wrapper } = await opened(undefined, rect(100, 128, 342, 370))
        expect(style).toContain('right: 20px')
        expect(style).not.toContain('left:')
        expect(classes).toContain('origin-top-right')
        wrapper.unmount()
      })

      it('keeps inside the window when it fits neither way', async () => {
        Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 220 })
        const { style, wrapper } = await opened(undefined, rect(100, 128, 90, 118))
        // 8px from the left edge: 220 - 20 - 192.
        expect(style).toContain('right: 20px')
        wrapper.unmount()
      })

      it('keeps inside the window when it fits neither way on a Persian page', async () => {
        document.documentElement.style.direction = 'rtl'
        Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 220 })
        const { style, wrapper } = await opened(undefined, rect(100, 128, 102, 130))
        // 8px from the right edge: 220 - 20 - 192.
        expect(style).toContain('left: 20px')
        wrapper.unmount()
      })
    })
  })
})
