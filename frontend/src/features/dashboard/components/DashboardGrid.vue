<script setup lang="ts">
/**
 * The only file that talks to GridStack (ADR-016 §5). Vue owns every widget's content and state;
 * GridStack owns positions while a person drags, and nothing else.
 *
 * What the evaluation on this toolchain found, and what this adapter therefore does:
 *  - Declarative <GridStackItem> children render nothing in GridStack 14 (they mount before the grid
 *    exists), so items are GridStack-owned - added and removed here from the `widgets` prop - and the
 *    wrapper teleports a tiny host into each, which renders the page's `item` slot for that id.
 *  - GridStack's own responsive mode lost a saved position after a 12 -> 1 -> 12 round trip without
 *    telling anyone, so this adapter picks the column count from its own width and lays the derived
 *    layout out explicitly (`deriveLayout`). Programmatic updates emit nothing it acts on.
 *  - A layout is committed once per finished drag or resize, read from the engine after the gesture
 *    ends - never per frame, and never from a change GridStack made on our behalf.
 *  - Drag and resize happen only in edit mode on the 12-column grid. Everywhere else, and for
 *    keyboard and touch users, the card's menu moves and resizes (WCAG 2.2, 2.5.7).
 *  - A type whose definition asks for content sizing (a KPI row, the freshness strip, a bar
 *    chart) is as tall as what it draws, re-measured whenever that changes - data arriving, text
 *    wrapping at a new width. Its frame wraps the content in an element that keeps the content's own
 *    height (composables/fitContent.ts); every card on a row ends with the tallest (`rowHeights`).
 *  - GridStack works in sub-rows of 10px, a quarter of the stored 40px row, so a card sized to its
 *    content wastes at most 10px rather than a whole row. Layouts are still stored in rows
 *    (`toStoredRows`); nothing outside this file sees a sub-row. A stored row becomes a sub-row by
 *    where the cards above it end on the grid (`gridTops`), not by four times its number: a card
 *    grown to its content would be covered by the next, and GridStack would move it to the bottom.
 *  - The grid reads the way the page does: on a Persian page its first column is on the right. A
 *    layout is stored once, counted from the start, so it is one dashboard read from either side.
 */
import { computed, defineComponent, h, inject, markRaw, onBeforeUnmount, onMounted, provide, ref, watch, type InjectionKey, type VNode } from 'vue'
import { GridStack as GridStackView, type GridStackOptions, type GridStackWidget } from 'gridstack/dist/vue'
import type { GridItemHTMLElement, GridStack } from 'gridstack'
import 'gridstack/dist/gridstack.css'
import { useI18n } from 'vue-i18n'
import { directionOf } from '@/i18n'
import type { WidgetInstance } from '../types/definition'
import { getWidget } from '../registry'
import { CONTRACT, typeSpec } from '../registry/contract'
import { loadingHeights } from '../composables/loadingHeights'
import { FIT_CONTENT, minimumPlotHeight } from '../composables/fitContent'
import { deriveLayout, gridTops, rowHeights, toStoredRows, type Columns } from '../composables/layout'

type Gesture = 'move' | 'resize'

const props = defineProps<{
  widgets: WidgetInstance[]
  dashboard?: string
  /** Edit mode: drag and resize are on, at 12 columns. */
  editable: boolean
}>()

const emit = defineEmits<{
  /** Every position at the end of one gesture. */
  commit: [positions: { id: string; x: number; y: number; w: number; h: number }[], gesture: Gesture]
  /** The column count in use, for the page to say why dragging is off on a narrow screen. */
  columns: [columns: Columns]
}>()

const slots = defineSlots<{
  item(props: { widget: WidgetInstance; columns: Columns }): VNode[]
}>()

/** A stored row is 40px; the grid works in quarters of it. The gap is the page's 20px block gap (16-ui). */
const ROW_HEIGHT = 40
const SUB_ROWS = 4
const CELL_HEIGHT = ROW_HEIGHT / SUB_ROWS
const GAP = 20

// Only a saved dashboard has a user-selected minimum. The template's boxes
// describe the bands and the layout of a new copy, including pre-Run lists.
const template = computed(() => props.dashboard?.startsWith('template:') === true)
const cache = loadingHeights(props.dashboard)
const root = ref<HTMLElement | null>(null)
const view = ref<{ getGrid: () => GridStack | null } | null>(null)
const columns = ref<Columns>(12)
const byId = computed(() => new Map(props.widgets.map((w) => [w.id, w])))

/** Whether a type is as tall as its content rather than its layout. */
function fitsContent(type: string | undefined): boolean {
  return type !== undefined && getWidget(type)?.ignoreSavedHeight === true
}

const RENDER: InjectionKey<(id: string) => VNode[] | null> = Symbol('dashboard-grid-render')
provide(RENDER, (id) => {
  const widget = byId.value.get(id)
  return widget ? slots.item({ widget, columns: columns.value }) : null
})

/** The content of each content-sized card on the grid, watched for its height. */
const fitted = new Set<HTMLElement>()
const stateObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(scheduleRefit)
// Changing the grid's height from its own resize callback would trigger
// another resize in the same delivery. DOM changes still refit in a microtask.
let frame = 0
const contentObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    scheduleRefit()
  })
})
provide(FIT_CONTENT, {
  observe: (content) => {
    fitted.add(content)
    contentObserver?.observe(content)
    if (content.parentElement) contentObserver?.observe(content.parentElement)
  },
  unobserve: (content) => {
    fitted.delete(content)
    contentObserver?.unobserve(content)
    if (content.parentElement) contentObserver?.unobserve(content.parentElement)
  },
})

/** What GridStack teleports into each item: the page's slot for that widget id. */
const Host = markRaw(
  defineComponent({
    name: 'DashboardGridHost',
    props: { id: { type: String, required: true } },
    setup(hostProps) {
      const render = inject(RENDER)!
      return () => h('div', { class: 'h-full' }, render(hostProps.id) ?? undefined)
    },
  }),
)

const components = { Host }

const { locale } = useI18n()
const rtl = computed(() => directionOf(locale.value) === 'rtl')

/** A card is resized by its last corner: bottom right, or bottom left on a page read from the right. */
const resizeHandles = () => (rtl.value ? 'sw' : 'se')

const options: GridStackOptions = {
  column: 12,
  cellHeight: CELL_HEIGHT,
  margin: GAP / 2,
  mode: 'top',
  staticGrid: true,
  // Positions snap: a dashboard is rearranged tens of times a day at most, and gliding cards read
  // as the layout still moving (16-ui, Motion).
  animate: false,
  handle: '.dashboard-drag-handle',
  alwaysShowResizeHandle: true,
  rtl: rtl.value,
  resizable: { handles: resizeHandles() },
}

let applying = false

function grid(): GridStack | null {
  return view.value?.getGrid() ?? null
}

/** Makes the grid show `widgets` at the current column count, adding and removing items as needed. */
function sync() {
  const g = grid()
  if (!g) return

  const derived = deriveLayout(props.widgets, columns.value)
  const layouts = new Map(derived.map((w) => [w.id, w.layout]))
  const existing = new Map(g.getGridItems().map((el) => [String(el.gridstackNode?.id ?? ''), el] as const))
  // A content-sized card is as tall as its content, and the cards below it start where that ends.
  const drawn = new Map<string, number>()
  for (const w of derived) {
    const h = existing.get(w.id)?.gridstackNode?.h
    const width = Math.round((root.value?.clientWidth ?? 0) * w.layout.w / columns.value - GAP)
    const usual = (typeSpec(w.type)?.size.h ?? w.layout.h) * SUB_ROWS
    const saved = w.layout.h * SUB_ROWS
    const hint = props.dashboard ? cache.read(w.id, width, usual) : saved
    drawn.set(w.id, Math.max(template.value || fitsContent(w.type) ? 1 : saved, h ?? hint))
  }
  const tops = gridTops(derived, drawn, SUB_ROWS)

  applying = true
  g.batchUpdate()
  try {
    for (const [id, el] of existing) {
      if (!layouts.has(id)) g.removeWidget(el, true, false)
    }
    for (const widget of props.widgets) {
      const stored = layouts.get(widget.id)!
      // Rows to sub-rows: the only place a stored layout becomes the grid's unit.
      const layout = { x: stored.x, y: tops.get(widget.id)!, w: stored.w, h: drawn.get(widget.id)! }
      const spec = typeSpec(widget.type)
      const minW = columns.value === 12 ? (spec?.size.minW ?? 1) : 1
      const minH = template.value ? 1 : (spec?.size.minH ?? 1) * SUB_ROWS
      // The contract's tallest card: a resize stops there instead of making a height Save refuses.
      const maxH = CONTRACT.limits.maxWidgetHeight * SUB_ROWS
      const fits = fitsContent(widget.type)
      const el = existing.get(widget.id)
      if (!el) {
        g.addWidget({ id: widget.id, ...layout, minW, minH, maxH, component: 'Host', props: { id: widget.id } } as GridStackWidget as never)
        continue
      }
      const node = el.gridstackNode!
      // A content-sized card's height is its content's, never the stored one written back over it.
      const heightDiffers = !fits && node.h !== layout.h
      if (node.x !== layout.x || node.y !== layout.y || node.w !== layout.w || heightDiffers || node.minW !== minW || node.maxH !== maxH) {
        const { h: storedH, ...position } = layout
        g.update(el as GridItemHTMLElement, { ...position, ...(fits ? {} : { h: storedH }), minW, minH, maxH })
      }
    }
  } finally {
    g.batchUpdate(false)
    applying = false
  }
  g.setStatic(!(props.editable && columns.value === 12))
  scheduleRefit()
}

let refitQueued = false

/**
 * One refit for however many cards changed together, before the next paint. A microtask, not an
 * animation frame: a frame never comes in a hidden tab, and the cards would wait there unfitted.
 */
function scheduleRefit() {
  if (refitQueued) return
  refitQueued = true
  queueMicrotask(() => {
    refitQueued = false
    refit()
  })
}

/**
 * Sizes every content-sized card to what its content needs, every card on a row to the tallest.
 *
 * What a card needs is read from where it is now: its item's height, less the room inside its frame
 * that the content does not use (or plus what overflows). The content element keeps the content's
 * own height whatever the card's, so growing the card to its row never feeds back into the need.
 */
function refit() {
  const g = grid()
  if (!g || applying || fitted.size === 0 || root.value?.querySelector('.ui-draggable-dragging,.ui-resizable-resizing')) return
  const needs = new Map<string, number>()
  const widths = new Map<string, number>()
  const derived = deriveLayout(props.widgets, columns.value)
  for (const widget of derived) needs.set(widget.id, widget.layout.h * SUB_ROWS)
  for (const content of fitted) {
    const item = content.closest<GridItemHTMLElement>('.grid-stack-item')
    const node = item?.gridstackNode
    const box = item?.querySelector<HTMLElement>('.grid-stack-item-content')
    const body = content.parentElement
    if (!node?.id || !box || !body || !box.clientHeight) continue
    // A skeleton can be taller than a short card. A temporary scrollbar
    // must not change its cache key and bring the default height back.
    const width = box.offsetWidth || box.clientWidth
    const id = String(node.id)
    const widget = byId.value.get(id)
    if (!widget) continue
    const floor = template.value || fitsContent(widget.type) ? 1 : widget.layout.h * SUB_ROWS
    if (content.querySelector('[aria-busy="true"]') || content.closest('[data-pending]')) {
      const usual = (typeSpec(widget.type)?.size.h ?? widget.layout.h) * SUB_ROWS
      needs.set(id, Math.max(floor, cache.read(id, width, usual)))
      continue
    }
    const style = getComputedStyle(body)
    const room = body.clientHeight - (parseFloat(style.paddingBlockStart) || 0) - (parseFloat(style.paddingBlockEnd) || 0)
    const plot = content.querySelector<HTMLElement>('[data-card-plot]')
    const details = content.querySelector<HTMLDetailsElement>('details[open]')
    const list = content.querySelector<HTMLElement>('[data-list-min]')
    // Measure the plot's neighbours independently of the space the plot has been given.
    const natural = plot
      ? room - plot.getBoundingClientRect().height + minimumPlotHeight(plot)
          + (details && details.parentElement ? Math.max(0, details.parentElement.scrollHeight - details.parentElement.clientHeight) : 0)
      : list ? Number(list.dataset.listMin) : content.getBoundingClientRect().height
    const needed = box.clientHeight - room + natural
    needs.set(id, Math.max(floor, Math.ceil((needed + GAP) / CELL_HEIGHT)))
    if (!content.querySelector('[role="alert"]')) widths.set(id, width)
  }

  const heights = rowHeights(derived, needs, SUB_ROWS)
  if (!props.editable) cache.remember(heights, widths)
  const tops = gridTops(derived, heights, SUB_ROWS)
  const items = new Map(g.getGridItems().map((el) => [String(el.gridstackNode?.id ?? ''), el] as const))
  applying = true
  g.batchUpdate()
  try {
    for (const [id, h] of heights) {
      const el = items.get(id)
      const node = el?.gridstackNode
      const y = tops.get(id)!
      if (!el || !node || (node.h === h && node.y === y)) continue
      // An expanded list can exceed the server's resize limit. This extra
      // display space is not a request to change the saved height.
      const maxH = Math.max(h, CONTRACT.limits.maxWidgetHeight * SUB_ROWS)
      g.update(el, { y, h, maxH })
    }
  } finally {
    g.batchUpdate(false)
    applying = false
  }
}

/**
 * GridStack 14 subtracts the pointer from innerWidth in RTL, but the fixed card's
 * origin excludes the scrollbar on the right. Correct its box before GridStack
 * measures it for a drop. Overlay scrollbars and a scrollbar on the left cost zero.
 */
function startDrag() {
  if (!rtl.value) return
  const page = document.documentElement
  const gutter = Math.max(0, window.innerWidth - page.clientWidth - page.clientLeft)
  root.value?.style.setProperty('--drag-gutter', `${gutter}px`)
}

const initialHeights = new Map<string, number>()

function startResize() {
  initialHeights.clear()
  for (const n of grid()?.engine.nodes ?? []) initialHeights.set(String(n.id), n.h ?? 1)
}

/** After a drag or resize ends: every position, as one commit. */
function endGesture(gesture: Gesture) {
  // The engine settles pushed neighbours after the stop event; read it on the next task.
  setTimeout(() => {
    const g = grid()
    if (!g || applying || columns.value !== 12) return
    const places = g.engine.nodes.map((n) => ({ id: String(n.id), x: n.x ?? 0, y: n.y ?? 0, w: n.w ?? 1, h: n.h ?? 1 }))
    const sized = new Set(props.widgets.filter((w) => fitsContent(w.type)).map((w) => w.id))
    for (const p of places) {
      const previous = byId.value.get(p.id)?.layout
      if (previous && (gesture === 'move' || initialHeights.get(p.id) === p.h)) p.h = previous.h * SUB_ROWS
    }
    initialHeights.clear()
    emit('commit', toStoredRows(places, SUB_ROWS, sized), gesture)
  }, 0)
}

function columnsFor(width: number): Columns {
  return width >= 1024 ? 12 : width >= 640 ? 6 : 1
}

// Ids, types and positions only: a config or title change redraws the widget without touching the grid.
watch(
  () => props.widgets.map((w) => `${w.id}:${w.type}:${w.layout.x},${w.layout.y},${w.layout.w},${w.layout.h}`).join('|'),
  () => sync(),
)
watch(() => props.editable, () => sync())

/*
  The language changed, and the page turned over. The cards are not drawn again - a list that was run or a box half
  filled in is theirs - so the grid turns where it stands. GridStack reads `rtl` when it places a card and when it makes
  one draggable, and it writes one side only: the other side is cleared here, and drag and resize, which a static grid
  has none of, are made anew when `sync` ends that.
*/
watch(rtl, (now) => {
  const g = grid()
  if (!g) return
  g.setStatic(true)
  g.opts.rtl = now
  g.opts.resizable = { ...g.opts.resizable, handles: resizeHandles() }
  g.el.classList.toggle('grid-stack-rtl', now)
  for (const { style } of g.getGridItems()) {
    const fromStart = now ? style.left : style.right
    style.left = now ? '' : fromStart
    style.right = now ? fromStart : ''
  }
  sync()
})

let observer: ResizeObserver | null = null

onMounted(() => {
  if (root.value) columns.value = columnsFor(root.value.clientWidth)
  const g = grid()
  if (g && columns.value !== 12) g.column(columns.value, 'none')
  sync()
  emit('columns', columns.value)

  observer = new ResizeObserver(() => {
    if (!root.value) return
    const next = columnsFor(root.value.clientWidth)
    if (next === columns.value) return
    columns.value = next
    grid()?.column(next, 'none')
    sync()
    emit('columns', next)
  })
  if (root.value) {
    observer.observe(root.value)
    stateObserver?.observe(root.value, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['aria-busy', 'data-list-min', 'data-pending', 'open'],
    })
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  if (frame) cancelAnimationFrame(frame)
  stateObserver?.disconnect()
  contentObserver?.disconnect()
  fitted.clear()
})

defineExpose({ sync, refit, columns })
</script>

<template>
  <div ref="root" class="dashboard-grid" :class="{ 'is-editing': editable && columns === 12 }">
    <GridStackView
      ref="view"
      :options="options"
      :components="components"
      @dragstart="startDrag"
      @dragstop="endGesture('move')"
      @resizestart="startResize"
      @resizestop="endGesture('resize')"
    />
  </div>
</template>

<style scoped>
/*
  GridStack positions items with its own CSS; the cards inside are ours. Its placeholder (where a
  dragged card will land) takes the accent tint instead of the library's grey, so it reads as this
  app's - drawn with tokens, never literal colours.
*/
.dashboard-grid :deep(.grid-stack-placeholder > .placeholder-content) {
  background: var(--c-accent-subtle);
  border: 1px dashed var(--c-accent);
  border-radius: var(--radius-lg);
}

.dashboard-grid :deep(.grid-stack-rtl > .grid-stack-item.ui-draggable-dragging) {
  translate: var(--drag-gutter, 0) 0;
}

/* A loading placeholder has no scrollable information. Keep it inside the
   space reserved for this card until the content can be measured. */
.dashboard-grid :deep(.grid-stack-item-content:has([data-card-loading])) {
  overflow: clip;
}

/* The library's resize glyph is a dark SVG; in edit mode a token-drawn corner is visible in both themes. */
.dashboard-grid :deep(.grid-stack-item > :is(.ui-resizable-se, .ui-resizable-sw)) {
  background: none;
  width: 16px;
  height: 16px;
  inset-inline-end: 6px;
  bottom: 6px;
  border-inline-end: 2px solid var(--c-border-strong);
  border-bottom: 2px solid var(--c-border-strong);
  border-end-end-radius: 3px;
  transform: none;
}
</style>
