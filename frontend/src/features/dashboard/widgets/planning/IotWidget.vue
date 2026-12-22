<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useIot } from '@/api/planning'
import DimensionTable from '@/design-system/DimensionTable.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { serviceText } from '@/i18n/service'
import { formatFull } from '@/lib/format'
import { useKept } from '../overview/shared/useKept'
import type { PlanningIotConfig } from './config'
import PlanningCard from './PlanningCard.vue'

/** The machines on the network: how many, and split by what they are, what they lose with 2G/3G, or how many SIMs they carried. */
const props = defineProps<WidgetViewProps<PlanningIotConfig>>()
const { t } = useI18n()
const split = computed(() => props.instance.config.split)
const active = useQueryActive(props)
const query = useIot(null, {}, active)
const data = useWidgetData(props, query, (raw) => (raw as SnapshotData<'planning.iot'>).view)
const { value, loading, updating } = useKept(data)

const rows = computed(() => {
  const view = value.value
  if (!view) return []
  // The device types are GSMA's own names; the other two are the product's, and in the reader's language.
  const source = { deviceType: view.byDeviceType, exposure: view.exposure, simRotation: view.simRotation }[split.value]
  const count = (r: (typeof source)[number]) => (split.value === 'simRotation' ? r.numbers : r.handsets)
  const total = source.reduce((sum, r) => sum + count(r), 0) || 1
  return source.map((r) => ({
    key: split.value === 'deviceType' ? r.label : serviceText(r.label), count: count(r), percent: (100 * count(r)) / total,
  }))
})
</script>

<template>
  <PlanningCard
    :lead="t('planningCards.iot')" :subtitle="instance.subtitle" :data="data" :loading="loading" :updating="updating"
    built :run="value?.run" tab="iot" :mode="mode"
  >
    <template v-if="value">
      <div class="flex min-h-0 flex-1 flex-col gap-3">
        <div class="tabular flex flex-wrap items-baseline gap-x-2 text-xs">
          <p class="text-[var(--c-text-secondary)]">
            <I18nT keypath="planningCards.iotCount" :plural="value.devices.handsets" scope="global">
              <template #n><span class="text-2xl font-semibold text-[var(--c-text)]">{{ formatFull(value.devices.handsets) }}</span></template>
            </I18nT>
          </p>
          <p class="text-[var(--c-text-muted)]">{{ t('planningCards.onNumbers', { n: formatFull(value.devices.numbers) }, value.devices.numbers) }}</p>
        </div>
        <div class="min-h-0 flex-1 overflow-auto">
          <DimensionTable
            :rows="rows" :header="t(`planningCards.split.${split}`)"
            :unit="t(split === 'simRotation' ? 'dashboard.widget.options.identifiers' : 'planningCards.devices')" :selectable="false"
          />
        </div>
      </div>
    </template>
  </PlanningCard>
</template>
