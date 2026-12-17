<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRiskDaily, type RiskChangeDay } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import RiskDailyChart from '@/features/risk/RiskDailyChart.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import { DASHBOARD_CONTEXT, type WidgetViewProps } from '@/features/dashboard/types/widget'
import type { SimChangeEvidenceConfig } from './config'
import RiskNotice from './RiskNotice.vue'
import { useRiskSource } from './shared'
import { cutToWindow, lastDate } from '../overview/shared/series'
import { useKept } from '../overview/shared/useKept'

/**
 * Numbers whose SIM changed, per day: what the risk lists count, and what the screens set aside
 * because the feed listed one of their SIMs under several numbers. The evidence behind the
 * SIM-change rule, in the dashboard's date range. Names nobody.
 */
const props = defineProps<WidgetViewProps<SimChangeEvidenceConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'risk.simChangeEvidence'>

const { active, status, ready } = useRiskSource(props)
const query = useRiskDaily(() => active.value && ready.value)
const daily = useWidgetData(props, query, (raw) => (raw as Snapshot).daily ?? undefined)
const { value: data, loading, updating } = useKept(daily)

const context = inject(DASHBOARD_CONTEXT, null)
const days = computed<RiskChangeDay[]>(() => data.value?.days ?? [])
const window = computed(() => resolveRange(props.lens.range, context?.dataThrough.value ?? lastDate(days.value)))
const shown = computed(() => cutToWindow(days.value, window.value))
const lastChange = computed(() => props.instance.config.series.includes('changes')
  ? lastDate(days.value.filter(day => day.changes > 0)) : null)
const canWiden = computed(() => {
  if (!lastChange.value || props.mode !== 'view' || !context?.setRange || props.instance.overrides?.range) return false
  const wider = resolveRange('last180', context.dataThrough.value ?? lastDate(days.value))
  return props.lens.range !== 'last180' && !!wider.from && lastChange.value >= wider.from
})
const whole = computed(() => window.value.from === null && window.value.to === null)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.risk.simChangeEvidence.caption') }}<template v-if="instance.config.showFlagged">{{
        ' ' + t('dashboard.cards.risk.simChangeEvidence.shaded')
      }}</template>
    </p>
    <RiskNotice :status="status.data.value" />
    <AsyncBoundary
      v-if="!status.data.value || ready"
      class="min-h-0 flex-1"
      :is-loading="status.isPending.value || loading"
      :is-error="status.isError.value || daily.isError.value"
      :error="status.error.value ?? daily.error.value"
      :is-empty="!loading && shown.length === 0"
      :empty-message="t(lastChange ? 'dashboard.card.noSim' : days.length === 0 ? 'dashboard.cards.risk.simChangeEvidence.noChanges' : 'dashboard.cards.risk.simChangeEvidence.noDay')"
      min-height="10rem"
      gap="none"
      @retry="status.isError.value ? status.refetch() : daily.refetch()"
    >
      <template v-if="lastChange" #empty-action>
        <I18nT keypath="dashboard.card.lastSim" tag="p" class="text-sm text-[var(--c-text-secondary)]" scope="global">
          <template #date><DateText :value="lastChange" /></template>
        </I18nT>
        <Button v-if="canWiden" size="sm" @click="context?.setRange?.('last180')">{{ t('dashboard.card.show180') }}</Button>
      </template>
      <div data-card-plot class="relative min-h-0 flex-1">
        <RiskDailyChart
          :days="shown"
          :series="instance.config.series"
          :show-flagged="instance.config.showFlagged"
          :zoom-start="whole ? 50 : 0"
          height="100%"
        />
      </div>
    </AsyncBoundary>
  </div>
</template>
