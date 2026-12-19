import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import type { GridItemHTMLElement } from 'gridstack'
import { GridStack as GridStackView } from 'gridstack/dist/vue'
import { i18n } from '@/i18n'
import { minimumPlotHeight } from '@/features/dashboard/composables/fitContent'
import DashboardGrid from '@/features/dashboard/components/DashboardGrid.vue'
import WidgetFrame from '@/features/dashboard/components/WidgetFrame.vue'
import { getWidget } from '@/features/dashboard/registry'
import { CONTRACT, defaultConfig } from '@/features/dashboard/registry/contract'
import type { WidgetInstance } from '@/features/dashboard/types/definition'

/*
  What the grid tells GridStack about each card. Positions and gestures need a real layout and are
  proven in the browser; the limits a resize must stop at are plain values on each node, and how a
  content-sized card is fitted is arithmetic over the heights it reads, which a test can set.
*/
function widget(id: string, h: number, type = 'metric.kpi', y = 0, x = 0, w = 12): WidgetInstance {
  return {
    id,
    type,
    configVersion: CONTRACT.types[type]!.configVersion,
    title: null,
    subtitle: null,
    config: defaultConfig(type),
    overrides: {},
    layout: { x, y, w, h },
  } as WidgetInstance
}

function items(root: Element) {
  return Array.from(root.querySelectorAll<GridItemHTMLElement>('.grid-stack-item'))
}

function item(root: Element, id: string) {
  const found = items(root).find((el) => el.gridstackNode?.id === id)
  if (!found) throw new Error(`no grid item ${id}`)
  return found
}

/** A card the way the page draws one: in its frame, content-sized when its type says so. */
function frame({ widget: w }: { widget: WidgetInstance }) {
  return [h(WidgetFrame, { title: w.id, fit: getWidget(w.type)?.ignoreSavedHeight === true }, () => h('div', { class: 'content' }))]
}

/** Lays a card out as a browser would: the item's inner box, the frame body's room, the content's own height. */
function lay(el: GridItemHTMLElement, box: number, room: number, content: number) {
  Object.defineProperty(el.querySelector('.grid-stack-item-content')!, 'clientHeight', { configurable: true, value: box })
  const wrapper = el.querySelector<HTMLElement>('[data-fit-content]')!
  Object.defineProperty(wrapper.parentElement!, 'clientHeight', { configurable: true, value: room })
  wrapper.getBoundingClientRect = () => ({ height: content }) as DOMRect
}

/** The grid picks its column count from its width, which the test DOM does not lay out: a desktop one. */
function atDesktopWidth() {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1200 })
}

describe('the dashboard grid', () => {
  afterEach(() => {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth
  })

  it('reserves the same height before and after the last ranked bar fits', () => {
    const plot = document.createElement('div')
    plot.dataset.cardPlot = 'bars'
    const chart = document.createElement('div')
    plot.append(chart)
    document.body.append(plot)
    for (let i = 0; i < 10; i++) {
      const row = document.createElement('div')
      row.style.marginBlockEnd = i < 9 ? '4px' : '0'
      row.getBoundingClientRect = () => new DOMRect(0, 0, 100, 24)
      chart.append(row)
    }
    Object.defineProperty(plot, 'scrollHeight', { value: 276 })
    let room = 256
    Object.defineProperty(plot, 'clientHeight', { get: () => room })
    expect(minimumPlotHeight(plot)).toBe(276)
    room = 276
    expect(minimumPlotHeight(plot)).toBe(276)
    room = 400
    expect(minimumPlotHeight(plot)).toBe(276)
    chart.lastElementChild!.remove()
    chart.lastElementChild!.remove()
    expect(minimumPlotHeight(plot)).toBe(240)
    plot.remove()
  })

  it('allows a short template prompt but keeps the saved height of its copy', async () => {
    atDesktopWidth()
    for (const [dashboard, expected] of [['template:security-risk', 170], ['12', 400]] as const) {
      const wrapper = mount(DashboardGrid, {
        props: { dashboard, widgets: [widget('w_waiting', 10, 'risk.list')], editable: false },
        slots: { item: () => [h(WidgetFrame, { title: 'Risk', fit: true }, () => h('div'))] },
        attachTo: document.body,
      })
      await flushPromises()
      const list = item(wrapper.element, 'w_waiting')
      lay(list, 380, 310, 80)
      ;(wrapper.vm as unknown as { refit: () => void }).refit()
      expect(list.gridstackNode!.h! * list.gridstackNode!.grid!.getCellHeight()).toBe(expected)
      expect(wrapper.emitted('commit')).toBeUndefined()
      wrapper.unmount()
    }
  })

  it("stops a resize at the contract's tallest card, so a drag cannot make a height Save refuses", async () => {
    const wrapper = mount(DashboardGrid, {
      props: { widgets: [widget('w_grid0001', 4)], editable: true },
      slots: { item: () => h('div') },
      attachTo: document.body,
    })
    await flushPromises()

    const node = items(wrapper.element)[0]!.gridstackNode!
    // In pixels, whatever unit the grid counts in: 40 rows of 40px.
    expect(node.maxH! * node.grid!.getCellHeight()).toBe(CONTRACT.limits.maxWidgetHeight * 40)
    wrapper.unmount()
  })

  it('fits each content-sized card to its content, and every card on a row to the tallest', async () => {
    atDesktopWidth()
    const wrapper = mount(DashboardGrid, {
      props: {
        widgets: [
          widget('w_vendors', 9, 'device.top', 0, 0, 6),
          widget('w_models', 9, 'device.top', 0, 6, 6),
          widget('w_trend', 10, 'change.daily', 9),
        ],
        editable: false,
      },
      slots: { item: frame },
      attachTo: document.body,
    })
    await flushPromises()
    const vendors = item(wrapper.element, 'w_vendors')
    const models = item(wrapper.element, 'w_models')
    const cell = vendors.gridstackNode!.grid!.getCellHeight()

    // Vendors' content overflows its body by 100px; models' leaves 50px unused.
    lay(vendors, 340, 300, 400)
    lay(models, 340, 300, 250)
    ;(wrapper.vm as unknown as { refit: () => void }).refit()

    // Vendors needs 340 + 100 = 440px inside, 460px with the gap; models would need 290px, but a row ends together.
    expect(vendors.gridstackNode!.h! * cell).toBe(460)
    expect(models.gridstackNode!.h! * cell).toBe(460)
    // A fixed card keeps its layout height.
    expect(item(wrapper.element, 'w_trend').gridstackNode!.h! * cell).toBe(10 * 40)
    wrapper.unmount()
  })

  it('wastes less than a stored row on a content-sized card: the grid counts in quarters of one', async () => {
    const wrapper = mount(DashboardGrid, {
      props: { widgets: [widget('w_freshness', 4, 'ops.freshness')], editable: false },
      slots: { item: frame },
      attachTo: document.body,
    })
    await flushPromises()
    const freshness = item(wrapper.element, 'w_freshness')
    const cell = freshness.gridstackNode!.grid!.getCellHeight()

    // 190px of content: 210px with the gap, which whole 40px rows would round up to 240.
    lay(freshness, 140, 140, 190)
    ;(wrapper.vm as unknown as { refit: () => void }).refit()
    expect(freshness.gridstackNode!.h! * cell).toBe(210)
    wrapper.unmount()
  })

  it("never writes the stored height back over a content-sized card's own", async () => {
    const wrapper = mount(DashboardGrid, {
      props: { widgets: [widget('w_grid0001', 3, 'metric.kpiSummary'), widget('w_grid0003', 10, 'change.daily', 3)], editable: false },
      slots: { item: () => h('div') },
      attachTo: document.body,
    })
    await flushPromises()
    const row = item(wrapper.element, 'w_grid0001')
    // As a refit would after measuring two rows of KPI cards.
    row.gridstackNode!.grid!.update(row, { h: 21 })

    // Any change to the dashboard re-syncs every card.
    await wrapper.setProps({ widgets: [widget('w_grid0001', 3, 'metric.kpiSummary'), widget('w_grid0003', 10, 'change.daily', 4)] })
    await flushPromises()
    expect(item(wrapper.element, 'w_grid0001').gridstackNode?.h).toBe(21)
    wrapper.unmount()
  })

  it('keeps a card that grew to its content where it is when editing starts, and the cards below it in order', async () => {
    // Data freshness needed a sub-row more than its four stored rows, and the cards below moved down for it. Edit wrote
    // the stored rows back, which put the cards below over it, and GridStack moved the grown card out of their way - to
    // the bottom (measured in a browser, 2026-12-05).
    atDesktopWidth()
    const wrapper = mount(DashboardGrid, {
      props: {
        widgets: [
          widget('w_fresh', 4, 'ops.freshness'),
          widget('w_churn', 10, 'change.simHandset', 4, 0, 6),
          widget('w_moves', 10, 'change.vendorMovement', 4, 6, 6),
        ],
        editable: false,
      },
      slots: { item: frame },
      attachTo: document.body,
    })
    await flushPromises()
    // 10px more than its body holds: 17 sub-rows against the 16 of its stored rows.
    lay(item(wrapper.element, 'w_fresh'), 140, 100, 110)
    ;(wrapper.vm as unknown as { refit: () => void }).refit()
    const tops = () => Object.fromEntries(['w_fresh', 'w_churn', 'w_moves'].map((id) => [id, item(wrapper.element, id).gridstackNode!.y]))
    expect(tops()).toEqual({ w_fresh: 0, w_churn: 17, w_moves: 17 })

    await wrapper.setProps({ editable: true })
    await flushPromises()
    expect(tops()).toEqual({ w_fresh: 0, w_churn: 17, w_moves: 17 })
    wrapper.unmount()
  })

  it('adds a card under one that grew to its content without moving the grown one', async () => {
    atDesktopWidth()
    const before = [widget('w_fresh', 4, 'ops.freshness'), widget('w_trend', 10, 'change.daily', 4)]
    const wrapper = mount(DashboardGrid, { props: { widgets: before, editable: true }, slots: { item: frame }, attachTo: document.body })
    await flushPromises()
    lay(item(wrapper.element, 'w_fresh'), 140, 100, 110)
    ;(wrapper.vm as unknown as { refit: () => void }).refit()

    await wrapper.setProps({ widgets: [...before, widget('w_added', 10, 'change.daily', 14)] })
    await flushPromises()
    const tops = Object.fromEntries(['w_fresh', 'w_trend', 'w_added'].map((id) => [id, item(wrapper.element, id).gridstackNode!.y]))
    // The new card's stored row, 14, is 56 sub-rows down; the card above it ends at 57.
    expect(tops).toEqual({ w_fresh: 0, w_trend: 17, w_added: 57 })
    wrapper.unmount()
  })

  describe('on a page read from the right', () => {
    afterEach(() => {
      i18n.global.locale.value = 'en'
    })

    // Two cards side by side: the first in the first four columns, the second in the eight after them.
    const pair = () => [widget('w_first', 4, 'metric.kpi', 0, 0, 4), widget('w_second', 4, 'metric.kpi', 0, 4, 8)]

    /** Which side a card is placed from, and the corner it is resized by. */
    function sides(root: Element, id: string) {
      const el = item(root, id)
      return {
        left: el.style.left,
        right: el.style.right,
        corner: [...el.querySelectorAll('.ui-resizable-handle')].map((handle) => (handle.className.match(/ui-resizable-(\w+)$/) ?? [])[1]),
      }
    }

    it('compensates only the scrollbar to the right of a fixed card, measured afresh on each drag', async () => {
      i18n.global.locale.value = 'fa'
      atDesktopWidth()
      const wrapper = mount(DashboardGrid, {
        props: { widgets: pair(), editable: true },
        slots: { item: () => h('div') },
        attachTo: document.body,
      })
      try {
        await flushPromises()
        const grid = wrapper.getComponent(GridStackView)
        const edge = vi.spyOn(document.documentElement, 'clientLeft', 'get')
        for (const [width, left, expected] of [[1217, 0, 17], [1217, 17, 0], [1200, 0, 0]] as const) {
          vi.stubGlobal('innerWidth', width)
          edge.mockReturnValue(left)
          grid.vm.$emit('dragstart', new Event('dragstart'), items(wrapper.element)[0]!)
          expect((wrapper.element as HTMLElement).style.getPropertyValue('--drag-gutter')).toBe(`${expected}px`)
        }
      } finally {
        vi.unstubAllGlobals()
        wrapper.unmount()
      }
    })

    it('counts its columns from the right, and resizes a card by its bottom-left corner', async () => {
      i18n.global.locale.value = 'fa'
      atDesktopWidth()
      const wrapper = mount(DashboardGrid, { props: { widgets: pair(), editable: true }, slots: { item: () => h('div') }, attachTo: document.body })
      await flushPromises()

      expect(wrapper.find('.grid-stack').classes()).toContain('grid-stack-rtl')
      // The same stored layout: four columns in, counted from the right.
      expect(sides(wrapper.element, 'w_second')).toEqual({ left: '', right: 'calc(4 * var(--gs-column-width))', corner: ['sw'] })
      expect(sides(wrapper.element, 'w_first').corner).toEqual(['sw'])
      wrapper.unmount()
    })

    it('turns where it stands when the language changes, and back, keeping each card and what is in it', async () => {
      atDesktopWidth()
      const wrapper = mount(DashboardGrid, {
        props: { widgets: pair(), editable: true },
        slots: { item: ({ widget: w }: { widget: WidgetInstance }) => [h('input', { class: 'typed', 'data-id': w.id })] },
        attachTo: document.body,
      })
      await flushPromises()
      expect(sides(wrapper.element, 'w_second')).toEqual({ left: 'calc(4 * var(--gs-column-width))', right: '', corner: ['se'] })
      const box = wrapper.find<HTMLInputElement>('input[data-id="w_second"]').element
      box.value = 'half typed'

      i18n.global.locale.value = 'fa'
      await nextTick()
      await flushPromises()
      expect(wrapper.find('.grid-stack').classes()).toContain('grid-stack-rtl')
      expect(sides(wrapper.element, 'w_second')).toEqual({ left: '', right: 'calc(4 * var(--gs-column-width))', corner: ['sw'] })

      i18n.global.locale.value = 'en'
      await nextTick()
      await flushPromises()
      expect(wrapper.find('.grid-stack').classes()).not.toContain('grid-stack-rtl')
      expect(sides(wrapper.element, 'w_second')).toEqual({ left: 'calc(4 * var(--gs-column-width))', right: '', corner: ['se'] })

      // Not drawn again: the same box, with what was typed in it; and nothing was moved, so nothing to save.
      expect(wrapper.find<HTMLInputElement>('input[data-id="w_second"]').element).toBe(box)
      expect(box.value).toBe('half typed')
      expect(wrapper.emitted('commit')).toBeUndefined()
      wrapper.unmount()
    })
  })
})
