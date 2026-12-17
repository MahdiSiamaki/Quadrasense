<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, provide, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import { formatFull } from '@/lib/format'
import { BAR_LIMIT, VISIBLE_ROWS, wholeRows } from '../composables/wholeRows'

const props = defineProps<{ widgetId: string; report?: boolean; overview?: boolean }>()
const { t } = useI18n()
const recorded = inject(VISIBLE_ROWS, null)
const body = ref<HTMLElement>()
const total = ref(0)
const limit = ref(props.report ? recorded?.get(props.widgetId) ?? 5 : 5)
const minimum = ref<number>()
const expanded = ref(false)
const first = ref(5)
provide(BAR_LIMIT, limit)
provide('dashboard-skeleton-rows', props.overview ? 8 : 5)

const FOOT = 40
let frameRequest = 0
let resize: ResizeObserver | undefined
let changes: MutationObserver | undefined

function measure() {
  const element = body.value
  if (!element) return
  const frame = element.closest<HTMLElement>('[data-fit-content]')?.parentElement
  const bars = element.querySelector<HTMLElement>('[data-bars]')
  // Always measure whole cells, including wrapped names and secondary lines.
  const rows = [...element.querySelectorAll<HTMLElement>('tbody > tr:has(td), ul > li')].filter(row => !row.closest('details'))
  const groups = element.querySelectorAll<HTMLElement>('tbody:has([scope="rowgroup"])')
  const count = bars ? Number(bars.dataset.bars) : rows.length
  total.value = count
  if (!count) {
    minimum.value = undefined
    return
  }
  let shown = count
  if (props.report) {
    shown = Math.min(count, recorded?.get(props.widgetId) ?? 5)
  } else if (frame) {
    for (const row of rows) row.removeAttribute('data-extra-row')
    for (const group of groups) group.removeAttribute('data-extra-row')
    const style = getComputedStyle(frame)
    const room = frame.clientHeight - parseFloat(style.paddingBlockStart || '0') - parseFloat(style.paddingBlockEnd || '0')
    // BarChart's automatic horizontal layout reserves 30 px per bar.
    const top = rows[0]?.getBoundingClientRect().top ?? 0
    const ends = bars
      ? Array.from({ length: count }, (_, i) => (i + 1) * 30)
      : rows.map(row => row.getBoundingClientRect().bottom - top)
    const used = bars ? 30 * Math.min(count, limit.value) : ends[count - 1]!
    const chrome = element.getBoundingClientRect().height - used
    const minCount = props.overview ? count : Math.min(5, count)
    const foot = count > minCount ? FOOT : 0
    const fits = room > 0 && room - chrome >= ends[count - 1]!
    if (!expanded.value) first.value = Math.max(minCount, wholeRows(ends, room - chrome - FOOT))
    shown = expanded.value || fits ? count : first.value
    minimum.value = Math.ceil(chrome + ends[(expanded.value ? count : minCount) - 1]! + foot)
    recorded?.set(props.widgetId, shown)
  }
  limit.value = shown
  for (const [i, row] of rows.entries()) row.toggleAttribute('data-extra-row', i >= shown)
  for (const group of groups) {
    group.toggleAttribute('data-extra-row', !group.querySelector('tr:not([data-extra-row]) > td'))
  }
}

function toggle() {
  expanded.value = !expanded.value
  measure()
}

onMounted(() => {
  measure()
  if (!body.value) return
  if (typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(() => {
      if (!frameRequest) frameRequest = requestAnimationFrame(() => {
        frameRequest = 0
        measure()
      })
    })
    resize.observe(body.value)
    const frame = body.value.closest('[data-fit-content]')?.parentElement
    if (frame) resize.observe(frame)
  }
  changes = new MutationObserver(measure)
  changes.observe(body.value, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-bars'] })
})
onBeforeUnmount(() => {
  if (frameRequest) cancelAnimationFrame(frameRequest)
  resize?.disconnect()
  changes?.disconnect()
})
</script>

<template>
  <div :data-list-min="minimum" :class="report ? 'report-list' : 'widget-list'">
    <div ref="body"><slot /></div>
    <footer
      v-if="limit < total || expanded"
      class="-mx-4 mt-auto flex min-h-10 shrink-0 items-center border-t px-4 text-xs text-[var(--c-text-secondary)]"
    >
      <span v-if="report">{{ t('dashboard.card.moreRows', { n: formatFull(total - limit) }) }}</span>
      <Button v-else variant="link" size="sm" class="-ms-2" :aria-expanded="expanded" @click="toggle">
        {{ t(expanded ? 'dashboard.card.firstRows' : 'dashboard.card.allRows', { n: formatFull(expanded ? first : total) }) }}
      </Button>
    </footer>
  </div>
</template>

<style scoped>
.widget-list {
  container: widget / inline-size;
}

.widget-list[data-list-min] {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.widget-list > div {
  flex: none;
}

.widget-list :deep(table) {
  overflow-wrap: anywhere;
}

@container widget (inline-size < 42rem) {
  .widget-list :deep(.wide-cell) {
    display: none;
  }

  .widget-list :deep(.narrow-cell) {
    display: block;
  }

  .widget-list :deep(td) {
    white-space: normal;
  }
}

.report-list :deep([data-extra-row]),
.widget-list :deep(li[data-extra-row]) {
  display: none;
}

/* Keep the column widths used to measure the rows. Removing the last
   cells from table layout can rewrap the first five and hide the footer. */
.widget-list :deep(tr[data-extra-row]),
.widget-list :deep(tbody[data-extra-row]) {
  visibility: collapse;
}
</style>
