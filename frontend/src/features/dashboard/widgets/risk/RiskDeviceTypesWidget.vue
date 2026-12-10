<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RULE_TITLES, useRiskDeviceTypes } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import BarChart from '@/design-system/BarChart.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import { useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import type { RiskDeviceTypesConfig } from './config'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'
import { useKept } from '../overview/shared/useKept'

/**
 * What a rule's list is made of, by GSMA device type: of the handset for IMEI rules, of the SIM's
 * most frequent TAC for SIM rules. Counts at the configured threshold; names nobody.
 */
const props = defineProps<WidgetViewProps<RiskDeviceTypesConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'risk.deviceTypes'>

const { active, status, ready } = useRiskSource(props)
const query = useRiskDeviceTypes(() => props.instance.config.rule, { enabled: () => active.value && ready.value })
const types = useWidgetData(props, query, (raw) => (raw as Snapshot).deviceTypes ?? undefined)
const { value: data, loading, updating } = useKept(types)

const sim = computed(() => status.data.value?.rules.find((r) => r.rule === props.instance.config.rule)?.family === 'Sim')
const unit = computed(() => t(sim.value ? 'dashboard.cards.risk.deviceTypes.unit.sims' : 'dashboard.cards.risk.deviceTypes.unit.imeis'))

/**
 * What each entity's device type is taken from - the handset for an IMEI list, the SIM's most frequent TAC for a SIM
 * list - named by the API's own value, and that value itself for one this card does not know.
 */
const BASIS: Record<string, string> = { handset: 'handset', 'most frequent TAC in 20 days': 'frequentTac' }
const caption = computed(() => {
  const basis = data.value?.basis ?? 'handset'
  const key = BASIS[basis]
  return t('dashboard.cards.risk.deviceTypes.caption', {
    title: RULE_TITLES[props.instance.config.rule] ?? props.instance.config.rule,
    basis: key ? t(`dashboard.cards.risk.deviceTypes.basis.${key}`) : basis,
  })
})

/** Shares of everything listed, before the limit cuts the tail. */
const rows = computed(() => {
  const all = data.value?.rows ?? []
  const total = all.reduce((sum, r) => sum + r.entities, 0) || 1
  return all.slice(0, props.instance.config.limit).map((r) => ({ key: r.deviceType, count: r.entities, percent: (100 * r.entities) / total }))
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">{{ caption }}</p>
    <RiskNotice :status="status.data.value" />
    <AsyncBoundary
      v-if="!status.data.value || ready"
      :class="instance.config.display === 'bar' ? 'shrink-0' : 'min-h-0 flex-1'"
      :is-loading="status.isPending.value || loading"
      :is-error="status.isError.value || types.isError.value"
      :error="status.error.value ?? types.error.value"
      :is-empty="!loading && rows.length === 0"
      :empty-message="t('dashboard.cards.risk.deviceTypes.empty')"
      min-height="8rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : types.refetch()"
    >
      <div v-if="instance.config.display === 'bar'" class="relative">
        <BarChart :data="rows" :unit="unit" height="auto" show-percent :selectable="false" />
      </div>
      <div v-else class="min-h-0 flex-1 overflow-auto">
        <DimensionTable :rows="rows" :header="t('dashboard.cards.risk.deviceTypes.header')" :unit="unit" :selectable="false" />
      </div>
    </AsyncBoundary>
  </div>
</template>
