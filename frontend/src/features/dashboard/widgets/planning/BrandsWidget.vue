<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlanningBrands } from '@/api/planning'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import BrandsTable from '@/features/planning/BrandsTable.vue'
import { formatFull, formatMonth } from '@/lib/format'
import { useKept } from '../overview/shared/useKept'
import type { PlanningBrandsConfig } from './config'
import PlanningCard from './PlanningCard.vue'

/** Which brands keep their customers when they change handset, over the whole data or its last whole month. */
const props = defineProps<WidgetViewProps<PlanningBrandsConfig>>()
const { t } = useI18n()
const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = usePlanningBrands(null, () => (config.value.period === 'month' ? 'latest' : null), active)
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'planning.brands'>).view)
const { value, loading, updating } = useKept(data)
const rows = computed(() => (value.value?.rows ?? []).slice(0, config.value.limit))
</script>

<template>
  <PlanningCard
    :lead="t('brands.subtitle')" :subtitle="instance.subtitle" :data="data" :loading="loading" :updating="updating"
    :built="value?.built !== false" :run="value?.run" tab="lifecycle" :mode="mode"
  >
    <div v-if="value" class="flex min-h-0 flex-1 flex-col gap-2">
      <BrandsTable :rows="rows" brief />
      <p class="text-xs text-[var(--c-text-secondary)]">
        <template v-if="value.month">{{ formatMonth(value.month) }} · </template>{{ t('brands.basis', { n: formatFull(value.changes) }, value.changes) }}
      </p>
    </div>
  </PlanningCard>
</template>
