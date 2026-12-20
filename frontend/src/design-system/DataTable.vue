<script lang="ts">
export interface DataColumn {
  key: string
  label: string
  numeric?: boolean
  sortable?: boolean
  rowHeader?: boolean
  nowrap?: boolean
  /** A long name can yield space to other columns. Its full text is in the detail. */
  flexible?: boolean
}
export interface TableSort {
  key: string
  direction: 'ascending' | 'descending'
}
</script>

<script setup lang="ts" generic="Row">
import { computed, reactive, watch } from 'vue'
import AsyncBoundary from './AsyncBoundary.vue'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

const props = defineProps<{
  label: string
  /** Omit for typed rows with their own conditional headers and cells. */
  columns?: readonly DataColumn[]
  rows: readonly Row[]
  rowKey: (row: Row, index: number) => string | number
  selected?: (row: Row) => boolean
  muted?: (row: Row) => boolean
  busy?: boolean
  rowTone?: (row: Row) => 'warning' | 'danger' | undefined
  detailLabel?: (row: Row) => string
  sort?: TableSort
  twoLines?: boolean
  /** Lists where every figure must fit beside a row header, even in a split view. */
  compact?: boolean
  loading?: boolean
  loadingRows?: number
  failed?: boolean
  error?: unknown
  emptyMessage?: string
  resetKey?: string | number
}>()
const emit = defineEmits<{ sort: [value: TableSort]; retry: [] }>()

const cellPadding = computed(() => props.compact
  ? '[&>th]:px-[0.5rem] [&>td]:px-[0.5rem] [&>*]:[overflow-wrap:anywhere]'
  : '[&>th]:px-[1rem] [&>td]:px-[1rem] [&>*]:[overflow-wrap:anywhere]')

const rowSurfaces = { warning: 'bg-[var(--c-warning-subtle)]', danger: 'bg-[var(--c-danger-subtle)]' }
function surface(row: Row) {
  if (props.selected?.(row)) return 'bg-[var(--c-surface-sunken)]'
  const tone = props.rowTone?.(row)
  return tone ? rowSurfaces[tone] : 'hover:bg-[var(--c-surface-hover)]'
}

const open = reactive(new Set<string | number>())
watch(() => props.resetKey, () => open.clear())
watch(() => props.rows.map(props.rowKey), keys => {
  const available = new Set(keys)
  for (const id of open) if (!available.has(id)) open.delete(id)
})

function toggle(row: Row, index: number) {
  const id = props.rowKey(row, index)
  if (open.has(id)) open.delete(id)
  else open.add(id)
}

function activate(event: MouseEvent, row: Row, index: number) {
  if (!props.detailLabel || event.defaultPrevented) return
  const interactive = 'a, button, input, select, textarea, label, summary, [contenteditable], [role="button"], [role="link"]'
  if (event.target instanceof Element && event.target.closest(interactive)) return
  if (window.getSelection()?.toString()) return
  toggle(row, index)
}

function sortBy(key: string) {
  const ascending = props.sort?.key === key && props.sort.direction === 'ascending'
  emit('sort', { key, direction: ascending ? 'descending' : 'ascending' })
}
</script>

<template>
  <div class="min-w-0">
    <slot name="heading" />
    <AsyncBoundary
      :is-loading="loading === true" :is-error="failed === true" :error="error"
      :is-empty="!rows.length && !$slots.cells" :empty-message="emptyMessage" min-height="0" gap="none"
      @retry="emit('retry')"
    >
      <template #skeleton>
        <div class="h-[2.25rem] border-b" />
        <div v-for="i in loadingRows ?? 5" :key="i" class="flex items-center gap-4 border-b px-4" :class="twoLines ? 'h-[3rem]' : 'h-[2.5rem]'">
          <!-- A table whose headings come from a slot still shows a bar on each row (R43). -->
          <span v-for="key in columns?.map((c) => c.key) ?? ['row']" :key="key" class="h-3 flex-1 rounded-full bg-[var(--c-surface-sunken)]" />
        </div>
      </template>
      <template #empty-action><slot name="empty-action" /></template>
      <table :aria-label="label" :aria-busy="busy" class="w-full text-start" :class="compact ? 'text-sm' : 'text-base'">
        <thead v-if="columns || $slots.headers" class="border-b text-xs text-[var(--c-text-secondary)]">
          <!-- The same headings and baselines also serve tables whose columns change together. -->
          <tr v-if="$slots.headers" class="[&>th]:h-[2.25rem] [&>th]:font-medium" :class="cellPadding">
            <slot name="headers" />
          </tr>
          <tr v-else>
            <th v-if="detailLabel" class="w-[2.25rem]" aria-hidden="true" />
            <th
              v-for="column in columns" :key="column.key"
              scope="col" class="h-[2.25rem] font-medium"
              :class="[{ 'w-1/4': column.flexible }, column.numeric ? 'text-end' : 'text-start', compact ? 'px-[0.5rem]' : 'px-[1rem]']"
              :aria-sort="sort?.key === column.key ? sort.direction : column.sortable ? 'none' : undefined"
            >
              <button
                v-if="column.sortable" type="button" class="inline-flex min-h-[1.5rem] items-center gap-1 text-inherit"
                @click="sortBy(column.key)"
              >
                <slot name="heading-cell" :column="column">{{ column.label }}</slot>
                <Icon name="down" :size="14" :class="{ 'rotate-180': sort?.key === column.key && sort.direction === 'ascending' }" />
              </button>
              <template v-else>
                <slot name="heading-cell" :column="column">{{ column.label }}</slot>
                <Icon v-if="sort?.key === column.key" name="down" :size="13"
                  class="inline-block" :class="{ 'rotate-180': sort.direction === 'ascending' }" />
              </template>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y">
          <template v-for="(row, index) in rows" :key="rowKey(row, index)">
            <tr
              :class="[
                surface(row), twoLines ? 'h-[3rem]' : 'h-[2.5rem]',
                { 'cursor-pointer': detailLabel, 'text-[var(--c-text-muted)]': muted?.(row) },
                $slots.cells ? cellPadding : '',
              ]"
              @click="activate($event, row, index)"
            >
              <td v-if="detailLabel" class="ps-[0.75rem]">
                <IconButton
                  icon="next" :size="28" :icon-size="15" :label="detailLabel(row)"
                  :aria-expanded="open.has(rowKey(row, index))"
                  class="transition-[rotate] duration-(--duration-popover)"
                  :class="{ 'rotate-90 rtl:-rotate-90': open.has(rowKey(row, index)) }"
                  @click.stop="toggle(row, index)"
                />
              </td>
              <slot v-if="$slots.cells" name="cells" :row="row" :index="index" />
              <template v-else>
                <component
                  :is="column.rowHeader ? 'th' : 'td'"
                  v-for="column in columns" :key="column.key"
                  :scope="column.rowHeader ? 'row' : undefined"
                  class="[overflow-wrap:anywhere]"
                  :class="[compact ? 'px-[0.5rem]' : 'px-[1rem]', { 'max-w-0': column.flexible },
                    column.numeric ? 'tabular text-end' : 'text-start', { 'whitespace-nowrap': column.nowrap, 'font-medium': column.rowHeader }]"
                >
                  <slot name="cell" :row="row" :column="column" />
                </component>
              </template>
            </tr>
            <tr v-if="detailLabel && open.has(rowKey(row, index))">
              <td :colspan="(columns?.length ?? 0) + 1" class="bg-[var(--c-canvas)] px-[1rem] py-[0.75rem] text-xs [overflow-wrap:anywhere]">
                <slot name="detail" :row="row" />
              </td>
            </tr>
          </template>
          <tr v-if="$slots.summary" class="h-[2.5rem]" :class="cellPadding">
            <slot name="summary" />
          </tr>
        </tbody>
      </table>
      <slot name="foot" />
    </AsyncBoundary>
  </div>
</template>
