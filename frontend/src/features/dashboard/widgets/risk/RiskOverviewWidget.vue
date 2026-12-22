<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { listTab } from '../../composables/riskLink'
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { type RiskRule, RULE_TITLES, useRiskOverview } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import WidgetBars from '../../components/WidgetBars.vue'
import DateText from '@/design-system/DateText.vue'
import RiskLevels from '@/features/risk/RiskLevels.vue'
import RiskNew from '@/features/risk/RiskNew.vue'
import { useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull } from '@/lib/format'
import type { RiskOverviewConfig } from './config'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'
import { useKept } from '../overview/shared/useKept'

/**
 * How many entities each rule lists at its configured threshold, at what level, and how many more
 * crossed it only through feed defects. Counts only - it names nobody, so it needs risk.view and
 * nothing more; opening a list is the risk page's job, behind the lookup permissions.
 */
const props = defineProps<WidgetViewProps<RiskOverviewConfig>>()
const { t } = useI18n()
const { can } = useAuth()
function destination(r: RiskRule) {
  const tab = listTab(r.list)
  const permission = { imei: Permission.LookupImei, sim: Permission.LookupImsi, number: Permission.LookupSubscriber }[tab]
  return props.mode === 'view' && can(permission) ? { path: '/risk', query: { tab, rule: r.rule } } : null
}
type Snapshot = SnapshotData<'risk.overview'>

const { active, status, ready } = useRiskSource(props)
const query = useRiskOverview(() => active.value && ready.value)
const overview = useWidgetData(props, query, (raw) => (raw as Snapshot).overview ?? undefined)
const { value: data, loading, updating } = useKept(overview)

const rules = computed(() => {
  const wanted = new Set<string>(props.instance.config.rules)
  return (status.data.value?.rules ?? []).filter((r) => wanted.has(r.rule))
})
const anyNew = computed(() => (data.value?.rules ?? []).some((c) => c.newEntries))
const counts = computed(() => new Map((data.value?.rules ?? []).map((c) => [c.rule, c])))

const bars = computed(() => {
  const rows = rules.value.map((r) => ({ key: RULE_TITLES[r.rule] ?? r.rule, count: counts.value.get(r.rule)?.listed ?? 0 }))
  const total = rows.reduce((sum, r) => sum + r.count, 0) || 1
  return rows.map((r) => ({ ...r, percent: (100 * r.count) / total }))
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null && mode !== 'view' && mode !== 'edit'" class="text-xs text-[var(--c-text-muted)]">
      <I18nT v-if="data" keypath="dashboard.cards.risk.overview.captionAsOf" scope="global">
        <template #date><DateText :value="data.asOf" /></template>
      </I18nT>
      <template v-else>{{ t('dashboard.cards.risk.overview.caption') }}</template>
    </p>
    <RiskNotice :status="status.data.value" />
    <AsyncBoundary
      v-if="!status.data.value || ready"
      :class="instance.config.display === 'bar' ? 'shrink-0' : 'min-h-0 flex-1'"
      :is-loading="status.isPending.value || loading"
      :is-error="status.isError.value || overview.isError.value"
      :error="status.error.value ?? overview.error.value"
      min-height="8rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : overview.refetch()"
    >
      <div v-if="instance.config.display === 'bar'" class="relative">
        <WidgetBars :data="bars" :unit="t('dashboard.cards.risk.overview.unit')" height="auto" :selectable="false" />
      </div>
      <div v-else class="min-h-0 flex-1">
        <DataTable :label="t('dashboard.titles.overviewPerRule')" :rows="rules" :row-key="r => r.rule" compact>
          <template #headers>
            <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.overview.column.rule') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.overview.column.listed') }}</th>
            <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.overview.column.level') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.overview.column.dataQuality') }}</th>
          </template>
          <template #cells="{ row: r }">
            <td>
              <RouterLink v-if="destination(r)" :to="destination(r)!" class="inline-flex min-h-6 items-center text-[var(--c-accent)] hover:underline">
                {{ RULE_TITLES[r.rule] ?? r.rule }}
              </RouterLink>
              <template v-else>{{ RULE_TITLES[r.rule] ?? r.rule }}</template>
            </td>
            <template v-if="counts.get(r.rule)">
              <td class="tabular text-end font-medium">
                <span class="inline-flex items-baseline gap-2">
                  <RiskNew :count="counts.get(r.rule)!.newEntries" :since="data?.comparedWith ?? null" brief />
                  {{ formatFull(counts.get(r.rule)!.listed) }}
                </span>
              </td>
              <td><span class="inline-flex flex-wrap items-center gap-1"><RiskLevels :count="counts.get(r.rule)!" /></span></td>
              <td class="tabular text-end text-[var(--c-text-secondary)]">{{ formatFull(counts.get(r.rule)!.dataQuality) }}</td>
            </template>
            <td v-else colspan="3" class="text-[var(--c-text-muted)]">
              {{ t(r.threshold === null ? 'dashboard.cards.risk.overview.notCalibrated' : 'dashboard.cards.risk.overview.notAvailable') }}
            </td>
          </template>
        </DataTable>
      </div>
    </AsyncBoundary>
    <footer class="-mx-4 flex min-h-10 shrink-0 flex-wrap items-center gap-1 border-t px-4 text-xs text-[var(--c-text-secondary)]">
      <span>{{ t('dashboard.cards.risk.observed') }}</span>
      <span v-if="anyNew && data?.comparedWith">
        <I18nT keypath="riskLists.newSince" scope="global"><template #day><DateText :value="data.comparedWith" /></template></I18nT>
      </span>
      <RouterLink v-if="mode === 'view'" to="/risk" class="inline-flex min-h-6 items-center text-[var(--c-accent)] hover:underline">{{ t('dashboard.cards.risk.overview.open') }}</RouterLink>
    </footer>
  </div>
</template>
