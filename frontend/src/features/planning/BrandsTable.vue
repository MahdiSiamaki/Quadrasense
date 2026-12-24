<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BrandRow } from '@/api/planning'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import { formatFull, formatMonth, formatPercent, formatSigned } from '@/lib/format'
import { useReportMode } from '@/lib/report-mode'

/**
 * One row a brand, opened to whom it lost customers to, whom it won them from, and how the months went. An exported
 * picture opens nothing, so its rows have no button.
 */
const props = defineProps<{ rows: BrandRow[]; brief?: boolean }>()
const { t } = useI18n()
const report = useReportMode()

const columns = computed<DataColumn[]>(() => [
  { key: 'brand', label: t('risk.columns.brand'), rowHeader: true },
  { key: 'left', label: t('brands.column.changed'), numeric: true },
  { key: 'stayed', label: t('brands.column.stayed') },
  ...(props.brief ? [] : [
    { key: 'gained', label: t('brands.column.gained'), numeric: true },
    { key: 'lost', label: t('brands.column.lost'), numeric: true },
  ]),
  { key: 'net', label: t('charts.net'), numeric: true },
])
const count = (row: BrandRow, key: string) => formatFull(row[key as 'left' | 'gained' | 'lost'])
const share = (row: BrandRow) => (row.left ? (100 * row.stayed) / row.left : null)
const tone = (net: number) => (net > 0 ? 'text-[var(--c-success-text)]' : net < 0 ? 'text-[var(--c-danger-text)]' : '')
</script>

<template>
  <DataTable
    :columns="columns" :label="t('brands.title')" :rows="rows" :row-key="r => r.brand" compact
    :sort="{ key: 'left', direction: 'descending' }"
    :detail-label="report ? undefined : r => t('brands.details', { brand: r.brand })"
  >
    <template #cell="{ row, column }">
      <bdi v-if="column.key === 'brand'">{{ row.brand }}</bdi>
      <span v-else-if="column.key === 'stayed'" class="flex items-center gap-2">
        <span class="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-[var(--c-surface-sunken)]" aria-hidden="true">
          <span class="block h-full rounded-full bg-[var(--c-accent)]" :style="{ width: `${share(row) ?? 0}%` }" />
        </span>
        <span class="tabular font-medium">{{ share(row) === null ? '—' : formatPercent(share(row)!, 1) }}</span>
      </span>
      <span v-else-if="column.key === 'net'" class="tabular font-medium" :class="tone(row.net)">{{ formatSigned(row.net) }}</span>
      <template v-else>{{ count(row, column.key) }}</template>
    </template>
    <template #detail="{ row }">
      <div class="grid gap-6 ps-8 text-sm sm:grid-cols-3">
        <div v-for="side in [{ key: 'to', rows: row.to }, { key: 'from', rows: row.from }]" :key="side.key">
          <h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t(`brands.${side.key}`, { brand: row.brand }) }}</h3>
          <dl class="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1">
            <template v-for="other in side.rows" :key="other.brand">
              <dt><bdi class="truncate-name">{{ other.brand }}</bdi></dt>
              <dd class="tabular text-end">{{ formatFull(other.changes) }}</dd>
            </template>
          </dl>
        </div>
        <div>
          <h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('brands.months') }}</h3>
          <dl class="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 gap-y-1">
            <template v-for="m in row.months" :key="m.month">
              <dt>{{ formatMonth(m.month) }}</dt>
              <dd class="tabular text-end">{{ m.stayedPercent === null ? '—' : formatPercent(m.stayedPercent, 1) }}</dd>
              <dd class="tabular text-end" :class="tone(m.net)">{{ formatSigned(m.net) }}</dd>
            </template>
          </dl>
        </div>
      </div>
    </template>
  </DataTable>
</template>
