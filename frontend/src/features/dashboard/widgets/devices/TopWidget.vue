<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useTopDimension, type Dimension } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import WidgetBars from '../../components/WidgetBars.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import type { TopConfig } from './config'
import { countUnit, countedBy } from '../overview/shared/countBy'
import { useDrill, type DrillKey } from '../overview/shared/drill'
import { lensCountBy, lensFilters } from '../overview/shared/filters'
import { useKept } from '../overview/shared/useKept'

/**
 * The largest values of a device dimension: vendors, manufacturers, models or TACs.
 *
 * `excludeUnknownBucket` leaves out the unknown-device bucket even when the dashboard shows unknown
 * devices, and the Top models preset turns it on. Not a cosmetic choice: "(unknown device)" is larger
 * than every real model, so including it dwarfs the bars and makes the models incomparable, which is
 * the one thing that chart exists to do. And it is not an answer to "which models are popular": it is
 * the absence of one.
 */
const props = defineProps<WidgetViewProps<TopConfig>>()
const { t } = useI18n()

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const countBy = computed(() => lensCountBy(props.lens))
const filters = computed(() => ({
  ...lensFilters(props.lens),
  ...(config.value.excludeUnknownBucket ? { includeUnknownDevice: false } : {}),
}))
const query = useTopDimension(() => config.value.dimension as Dimension, filters, () => config.value.limit, countBy, { enabled: active })
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'device.top'>).rows)
const { value: rows, loading, updating } = useKept(data)

const sorted = computed(() => {
  const list = [...(rows.value ?? [])]
  return config.value.sort === 'name' ? list.sort((a, b) => a.key.localeCompare(b.key)) : list
})

/** A lens filter exists for vendors and TACs; manufacturers and models have none to drill into. */
const DRILL: Record<TopConfig['dimension'], DrillKey | null> = {
  vendorCanonical: 'vendor',
  manufacturer: null,
  marketingName: null,
  tac: 'tac',
}

const { canDrill, drill } = useDrill(() => props.mode)
const drillable = computed(() => DRILL[config.value.dimension] !== null && canDrill(config.value.clickToFilter))

const caption = computed(() => {
  const parts = [countedBy(countBy.value)]
  if (config.value.excludeUnknownBucket && props.lens.includeUnknownDevice) parts.push(t('dashboard.cards.excludesUnknown'))
  if (drillable.value) parts.push(t(config.value.display === 'bar' ? 'dashboard.cards.clickBar' : 'dashboard.cards.clickRow'))
  return parts.join(' ')
})

/** The table's first heading: what the rows are. */
const header = computed(() => t(`dashboard.cards.top.headers.${config.value.dimension}`))

const isVendorLike = computed(() => config.value.dimension === 'vendorCanonical' || config.value.dimension === 'manufacturer')

function select(value: string) {
  drill(DRILL[config.value.dimension], value, config.value.clickToFilter)
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">{{ caption }}</p>

    <AsyncBoundary
      :class="config.display === 'bar' ? 'shrink-0' : 'min-h-0 flex-1'"
      :is-loading="loading"
      :is-error="data.isError.value"
      :error="data.error.value"
      :is-empty="!loading && sorted.length === 0"
      min-height="10rem"
      gap="none"
      @retry="data.refetch()"
    >
      <div v-if="config.display === 'bar'" class="relative">
        <WidgetBars
          :data="sorted"
          :unit="countUnit(countBy)"
          height="auto"
          :show-values="config.showValues"
          :show-percent="config.showPercent"
          :selectable="drillable"
          @select="select"
        />
      </div>
      <div v-else class="min-h-0 flex-1 overflow-auto">
        <DimensionTable
          :rows="sorted"
          :header="header"
          :unit="countUnit(countBy)"
          :show-count="config.showValues"
          :show-share="config.showPercent"
          :selectable="drillable"
          @select="select"
        />
      </div>
    </AsyncBoundary>

    <div v-if="isVendorLike" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      <p v-if="countBy === 'bindings'">
        <I18nT keypath="dashboard.cards.top.notes.bindings" scope="global">
          <template #term><strong>{{ t('dashboard.cards.top.notes.bindingsTerm') }}</strong></template>
        </I18nT>
      </p>
      <p v-else-if="countBy === 'subscribers'">
        <I18nT keypath="dashboard.cards.top.notes.subscribers" scope="global">
          <template #term><strong>{{ t('dashboard.cards.top.notes.subscribersTerm') }}</strong></template>
          <template #overlap><strong>{{ t('dashboard.cards.top.notes.overlap') }}</strong></template>
        </I18nT>
      </p>
      <p v-else>
        <I18nT keypath="dashboard.cards.top.notes.handsets" scope="global">
          <template #term><strong>{{ t('dashboard.cards.top.notes.handsetsTerm') }}</strong></template>
          <template #code><code class="font-mono">000000</code></template>
        </I18nT>
      </p>
    </div>
  </div>
</template>
