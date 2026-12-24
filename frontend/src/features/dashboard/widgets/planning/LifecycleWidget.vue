<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLifecycle } from '@/api/planning'
import CompositionBar from '@/design-system/CompositionBar.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { serviceText } from '@/i18n/service'
import { formatFull } from '@/lib/format'
import { useKept } from '../overview/shared/useKept'
import type { PlanningLifecycleConfig } from './config'
import PlanningCard from './PlanningCard.vue'

/** Handset changes since the data began: to a newer model, an older one, or the same again, and the largest moves. */
const props = defineProps<WidgetViewProps<PlanningLifecycleConfig>>()
const { t } = useI18n()
const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = useLifecycle(null, {}, active)
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'planning.lifecycle'>).view)
const { value, loading, updating } = useKept(data)

const COLORS = { newer: '--viz-3', older: '--viz-6', 'same-model': '--viz-5', 'not-stated': '--viz-null' }
const kinds = computed(() => (value.value?.kinds ?? []).map((k) => ({
  key: serviceText(k.label), count: k.changes, percent: k.sharePercent, color: COLORS[k.kind],
})))
const moves = computed(() =>
  ((config.value.by === 'vendor' ? value.value?.vendorMoves : value.value?.modelMoves) ?? []).slice(0, config.value.limit))
const columns = computed<DataColumn[]>(() => [
  { key: 'from', label: t('screens.users.from') },
  { key: 'to', label: t('screens.devices.to') },
  { key: 'changes', label: t('screens.planning.changes'), numeric: true },
])
</script>

<template>
  <PlanningCard
    :lead="t('planningCards.lifecycle')" :subtitle="instance.subtitle" :data="data" :loading="loading" :updating="updating"
    :built="value?.built !== false" :run="value?.run" tab="lifecycle" :mode="mode"
  >
    <div v-if="value" class="flex min-h-0 flex-1 flex-col gap-4">
      <CompositionBar :data="kinds" />
      <DataTable :columns="columns" :label="t('screens.planning.whereNumbersMovedFromAndTo')" :rows="moves" :row-key="m => `${m.from}→${m.to}`" compact>
        <template #cell="{ row, column }">
          <template v-if="column.key === 'changes'">{{ formatFull(row.changes) }}</template>
          <bdi v-else>{{ column.key === 'from' ? row.from : row.to }}</bdi>
        </template>
      </DataTable>
    </div>
  </PlanningCard>
</template>
