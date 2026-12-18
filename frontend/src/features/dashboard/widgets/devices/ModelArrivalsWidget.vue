<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { modelReadiness, useModelArrivals, useModelArrivalStatus } from '@/api/modelArrivals'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import ModelArrivalsChart from '@/features/devices/ModelArrivalsChart.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatMonth } from '@/lib/format'
import type { ModelArrivalsConfig } from './config'
import { useKept } from '../overview/shared/useKept'

/**
 * How many models the feed named for the first time, per month or week, since the first daily file.
 * The page's own chart, unchanged; the caption keeps its warning about the first weeks.
 */
const props = defineProps<WidgetViewProps<ModelArrivalsConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'device.modelArrivals'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)

const statusQuery = useModelArrivalStatus({ enabled: active })
const status = useWidgetData(props, statusQuery, (raw) => (raw as Snapshot).status)
const ready = computed(() => status.data.value?.ready === true)

const arrivalsQuery = useModelArrivals(() => config.value.grain, () => active.value && ready.value)
const arrivals = useWidgetData(props, arrivalsQuery, (raw) => (raw as Snapshot).arrivals ?? undefined)
const { value: data, loading: dataLoading, updating } = useKept(arrivals)

const loading = computed(() => status.isPending.value || (ready.value && dataLoading.value))
const dataStart = computed(() => status.data.value?.dataStart ?? null)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      <I18nT :keypath="`dashboard.cards.modelArrivals.caption.${config.grain === 'week' ? 'week' : 'month'}`" scope="global">
        <template #date><DateText :value="dataStart" /></template>
      </I18nT>
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="status.isError.value || arrivals.isError.value"
      :error="status.error.value ?? arrivals.error.value"
      :is-empty="ready && !loading && (data?.periods.length ?? 0) === 0"
      min-height="8rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : arrivals.refetch()"
    >
      <p
        v-if="status.data.value && !status.data.value.ready"
        class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-3 py-2 text-xs text-[var(--c-text-secondary)]"
        role="status"
      >
        {{ modelReadiness(status.data.value) }}
      </p>
      <template v-else-if="data">
        <div v-if="config.display === 'chart'" data-card-plot class="relative min-h-0 flex-1">
          <ModelArrivalsChart :data="data" height="100%" />
        </div>
        <div v-else class="min-h-0 flex-1 overflow-auto">
          <DataTable
            :label="t('dashboard.titles.newModels')"
            :rows="[...data.periods].reverse()"
            :row-key="p => p.periodStart"
            compact
          >
            <template #headers>
              <th scope="col" class="font-medium">
                {{ t(`dashboard.cards.modelArrivals.headers.${data.grain === 'week' ? 'week' : 'month'}`) }}
              </th>
              <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.modelArrivals.headers.models') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.modelArrivals.headers.known') }}</th>
            </template>
            <template #cells="{ row: p }">
              <td class="tabular whitespace-nowrap">
                <I18nT v-if="data.grain === 'week'" keypath="charts.weekOf" scope="global">
                  <template #date><DateText :value="p.periodStart" /></template>
                </I18nT>
                <template v-else>{{ formatMonth(p.periodStart) }}</template>
              </td>
              <td class="tabular text-end">{{ formatFull(p.models) }}</td>
              <td class="tabular text-end">{{ formatFull(p.knownModels) }}</td>
            </template>
          </DataTable>
        </div>
      </template>
    </AsyncBoundary>
    <p class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      <I18nT keypath="dashboard.cards.modelArrivals.firstWeeks" scope="global">
        <template #date><DateText :value="dataStart" /></template>
      </I18nT>
    </p>
  </div>
</template>
