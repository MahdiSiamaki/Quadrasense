<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { CHECK_LABELS, RULE_TITLES, useRiskOverview } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatPercent } from '@/lib/format'
import type { EvidenceQualityConfig } from './config'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'
import { useKept } from '../overview/shared/useKept'
import HelpTip from '@/design-system/HelpTip.vue'

/**
 * How much of each rule's evidence is clean: entities over the threshold on clean evidence, against
 * those over it only through feed defects (listed as data quality, never as risk), and the flagged
 * days in the rule's window that hold it at anomaly. The figures behind "observed, not proven".
 */
const props = defineProps<WidgetViewProps<EvidenceQualityConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'risk.evidenceQuality'>

const { active, status, ready } = useRiskSource(props)
const query = useRiskOverview(() => active.value && ready.value)
const overview = useWidgetData(props, query, (raw) => (raw as Snapshot).overview ?? undefined)
const { value: data, loading, updating } = useKept(overview)

const rows = computed(() => {
  const wanted = new Set<string>(props.instance.config.rules)
  const counts = new Map((data.value?.rules ?? []).map((c) => [c.rule, c]))
  return (status.data.value?.rules ?? [])
    .filter((r) => wanted.has(r.rule))
    .map((r) => {
      const c = counts.get(r.rule)
      const over = c ? c.listed + c.dataQuality : null
      return {
        rule: r.rule,
        listed: c?.listed ?? null,
        dataQuality: c?.dataQuality ?? null,
        defectShare: over ? ((c?.dataQuality ?? 0) / over) * 100 : null,
        hasView: r.hasDataQualityView,
        capped: c?.capped ?? false,
        flaggedDays: r.flaggedDays.length,
        windowDays: r.windowDays,
        checks: r.cappingChecks.map((x) => CHECK_LABELS[x] ?? x),
      }
    })
})

function heldBy(r: (typeof rows.value)[number]) {
  if (!r.flaggedDays) return r.checks.length ? t('dashboard.cards.risk.evidenceQuality.none') : '—'
  return t('dashboard.cards.risk.evidenceQuality.held', {
    n: formatFull(r.flaggedDays),
    days: r.windowDays === null ? '—' : formatFull(r.windowDays),
    checks: r.checks.join(t('lists.separator')),
  })
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null && mode !== 'view' && mode !== 'edit'" class="text-xs text-[var(--c-text-muted)]">
      <I18nT v-if="data" keypath="dashboard.cards.risk.evidenceQuality.captionAsOf" scope="global">
        <template #date><DateText :value="data.asOf" /></template>
      </I18nT>
      <template v-else>{{ t('dashboard.cards.risk.evidenceQuality.caption') }}</template>
    </p>
    <RiskNotice :status="status.data.value" />
    <AsyncBoundary
      v-if="!status.data.value || ready"
      class="min-h-0 flex-1"
      :is-loading="status.isPending.value || loading"
      :is-error="status.isError.value || overview.isError.value"
      :error="status.error.value ?? overview.error.value"
      min-height="6rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : overview.refetch()"
    >
      <div class="min-h-0 flex-1">
        <DataTable :label="t('dashboard.titles.evidenceQuality')" :rows="rows" :row-key="r => r.rule" compact>
          <template #headers>
            <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.evidenceQuality.column.rule') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.evidenceQuality.column.clean') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.evidenceQuality.column.defects') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.evidenceQuality.column.share') }}</th>
            <th scope="col" class="wide-cell font-medium">{{ t('dashboard.cards.risk.evidenceQuality.column.flagged') }}</th>
          </template>
          <template #cells="{ row: r }">
            <td>
              {{ RULE_TITLES[r.rule] ?? r.rule }}
              <span class="narrow-cell hidden text-xs text-[var(--c-text-secondary)]">{{ heldBy(r) }}</span>
            </td>
            <td class="tabular text-end">{{ r.listed === null ? '—' : formatFull(r.listed) }}</td>
            <td class="tabular text-end">
              <span v-if="!r.hasView" class="inline-flex items-center gap-1 text-[var(--c-text-muted)]">
                <span>{{ t('dashboard.cards.risk.evidenceQuality.na') }}</span>
                <HelpTip article="risk-evidence-quality" :label="t('dashboard.cards.risk.evidenceQuality.na')" :text="t('dashboard.cards.risk.evidenceQuality.naTitle')" />
              </span>
              <template v-else>{{ r.dataQuality === null ? '—' : formatFull(r.dataQuality) }}</template>
            </td>
            <td class="tabular text-end">
              {{ r.hasView && r.defectShare !== null ? formatPercent(r.defectShare) : '—' }}
            </td>
            <td class="wide-cell text-xs text-[var(--c-text-secondary)]">{{ heldBy(r) }}</td>
          </template>
        </DataTable>
      </div>
    </AsyncBoundary>
    <p class="shrink-0 text-xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.evidenceQuality.footer') }}</p>
  </div>
</template>
