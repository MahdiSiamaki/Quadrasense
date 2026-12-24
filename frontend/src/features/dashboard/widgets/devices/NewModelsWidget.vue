<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { modelReadiness, networkAgeText, useModelArrivalStatus, useNewModels } from '@/api/modelArrivals'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, isolated } from '@/lib/format'
import type { NewModelsConfig } from './config'
import { useKept } from '../overview/shared/useKept'

/**
 * Device models the daily files named for the first time, in the dashboard's date range.
 *
 * First seen is the first daily file that named one of the model's handsets - not a launch date.
 * Models the initial dump listed were seen before the data starts and never appear. The range counts
 * back from the arrivals' own last day, and "all" is everything since the first daily file.
 */
const props = defineProps<WidgetViewProps<NewModelsConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'device.newModels'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)

const statusQuery = useModelArrivalStatus({ enabled: active })
const status = useWidgetData(props, statusQuery, (raw) => (raw as Snapshot).status)
const ready = computed(() => status.data.value?.ready === true)

const window = computed(() => {
  const s = status.data.value
  if (!s?.dataThrough) return null
  const r = resolveRange(props.lens.range, s.dataThrough)
  return { from: r.from ?? s.dataStart, to: r.to ?? s.dataThrough }
})

const query = computed(() => ({
  from: window.value?.from,
  to: window.value?.to,
  brand: config.value.brand.trim() || undefined,
  deviceType: config.value.deviceType.trim() || undefined,
  knownOnly: config.value.knownOnly,
  page: 1,
  pageSize: config.value.limit,
}))
const listQuery = useNewModels(query, () => active.value && ready.value && window.value !== null)
const list = useWidgetData(props, listQuery, (raw) => (raw as Snapshot).models ?? undefined)
const { value: result, loading: listLoading, updating } = useKept(list)

const loading = computed(() => status.isPending.value || (ready.value && listLoading.value))
const caption = computed(() => {
  const parts: string[] = []
  const brand = config.value.brand.trim()
  const deviceType = config.value.deviceType.trim()
  // What a person typed keeps its own order among Persian words.
  if (brand) parts.push(t('dashboard.cards.newModels.brand', { brand: isolated(brand) }))
  if (deviceType) parts.push(t('dashboard.cards.newModels.deviceType', { type: isolated(deviceType) }))
  parts.push(t(config.value.knownOnly ? 'dashboard.cards.newModels.knownOnly' : 'dashboard.cards.newModels.withUnknown'))
  return parts.join(' ')
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.newModels.lead') }} {{ caption }}
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="status.isError.value || list.isError.value"
      :error="status.error.value ?? list.error.value"
      min-height="8rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : list.refetch()"
    >
      <Notice v-if="status.data.value && !status.data.value.ready">
        {{ modelReadiness(status.data.value) }}
      </Notice>
      <template v-else-if="result">
        <div class="min-h-0 flex-1">
          <DataTable :label="t('dashboard.titles.newModels')" :rows="result.rows" :row-key="m => m.tac" compact>
            <template #headers>
              <th scope="col" class="font-medium">{{ t('dashboard.cards.newModels.headers.model') }}</th>
              <th scope="col" class="font-medium">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</th>
              <th scope="col" class="wide-cell text-end font-medium">{{ t('dashboard.cards.newModels.headers.networkAge') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.newModels.headers.handsets') }}</th>
            </template>
            <template #cells="{ row: m }">
              <td class="min-w-0">
                <RouterLink
                  v-if="mode === 'view'"
                  :to="`/devices/${m.tac}`"
                  class="font-medium [overflow-wrap:anywhere] text-[var(--c-accent)] hover:underline"
              >
                  <bdi>{{ m.model ?? t('dashboard.cards.newModels.notInGsma') }}</bdi>
                </RouterLink>
                <bdi v-else class="font-medium [overflow-wrap:anywhere]">{{ m.model ?? t('dashboard.cards.newModels.notInGsma') }}</bdi>
                <span class="block text-xs text-[var(--c-text-muted)]">
                  <template v-if="m.brand"><bdi>{{ m.brand }}</bdi> · </template><span class="tabular font-mono">{{ m.tac }}</span>
                </span>
              </td>
              <td class="tabular whitespace-nowrap"><DateText :value="m.firstSeen" /></td>
              <td class="wide-cell tabular text-end whitespace-nowrap">{{ networkAgeText(m.networkAgeDays, false) }}</td>
              <td class="tabular text-end">{{ m.handsets === null ? '—' : formatFull(m.handsets) }}</td>
            </template>
            <template #summary v-if="result.rows.length === 0">
              <td colspan="4" class="text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.newModels.none') }}</td>
            </template>
          </DataTable>
        </div>
        <!-- Vue drops a line break between two components, so the space before the link is written out. -->
        <p class="shrink-0 text-xs text-[var(--c-text-muted)]">
          <I18nT
            :keypath="result.total > result.rows.length ? 'dashboard.cards.newModels.top' : 'dashboard.cards.newModels.total'"
            :plural="result.total"
            scope="global"
          >
            <template #shown>{{ formatFull(result.rows.length) }}</template>
            <template #n>{{ formatFull(result.total) }}</template>
            <template #from><DateText :value="result.from" /></template>
            <template #to><DateText :value="result.to" /></template>
          </I18nT><template v-if="result.fewSimsLeftOut">{{ ' ' }}{{ t('fewSims.leftOut', { n: formatFull(result.fewSimsLeftOut) }, result.fewSimsLeftOut) }}</template><template v-if="mode === 'view'">{{ ' ' }}<RouterLink to="/devices/new-models" class="text-[var(--c-accent)] hover:underline">
              {{ t('dashboard.cards.newModels.all') }}
            </RouterLink></template>
        </p>
      </template>
    </AsyncBoundary>
  </div>
</template>
