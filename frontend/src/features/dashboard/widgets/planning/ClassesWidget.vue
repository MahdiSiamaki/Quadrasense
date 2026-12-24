<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlanningClasses } from '@/api/planning'
import CompositionBar from '@/design-system/CompositionBar.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { CLASS_COLORS, classLabel, classSeries } from '@/features/planning/classes'
import PlanningTrendChart from '@/features/planning/PlanningTrendChart.vue'
import { formatFull, formatPercent } from '@/lib/format'
import { useKept } from '../overview/shared/useKept'
import type { PlanningClassesConfig } from './config'
import PlanningCard from './PlanningCard.vue'

/** Every number, by the class of the best handset it holds: the 2G/3G sunset, eSIM, or the second SIM. */
const props = defineProps<WidgetViewProps<PlanningClassesConfig>>()
const { t } = useI18n()
const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = usePlanningClasses(() => config.value.view, active)
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'planning.classes'>).view)
const { value, loading, updating } = useKept(data)

const rows = computed(() => (value.value?.classes ?? []).map((c) => ({
  key: classLabel(config.value.view, c), count: c.numbers, percent: c.sharePercent, color: CLASS_COLORS[c.class],
})))
const columns = computed<DataColumn[]>(() => [
  { key: 'key', label: t('screens.planning.class'), rowHeader: true },
  { key: 'count', label: t('dashboard.widget.options.numbers'), numeric: true },
  { key: 'percent', label: t('common.share'), numeric: true },
])
</script>

<template>
  <PlanningCard
    :lead="t(`planningCards.${config.view}`)" :subtitle="instance.subtitle" :data="data" :loading="loading" :updating="updating"
    :built="value?.built !== false" :run="value?.run" :tab="config.view" :mode="mode"
  >
    <template v-if="value">
      <CompositionBar v-if="config.display === 'composition'" :data="rows" />
      <div v-else-if="config.display === 'chart'" class="min-h-0 flex-1">
        <PlanningTrendChart fill :points="value.trend" :series="classSeries(config.view, value.classes)" :unit="t('risk.rules.SharedImeiNumbers30.unit')" />
      </div>
      <DataTable v-else :columns="columns" :label="t(`planningCards.${config.view}`)" :rows="rows" :row-key="r => r.key" compact>
        <template #cell="{ row, column }">
          <span v-if="column.key === 'key'" class="flex items-center gap-2">
            <span class="size-2 shrink-0 rounded-full" :style="{ background: `var(${row.color})` }" aria-hidden="true" />{{ row.key }}
          </span>
          <template v-else>{{ column.key === 'count' ? formatFull(row.count) : formatPercent(row.percent) }}</template>
        </template>
      </DataTable>
    </template>
  </PlanningCard>
</template>
