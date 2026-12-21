<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { computed, inject } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDailyChanges, useDailyChurn } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import { DASHBOARD_CONTEXT, type WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatDecimal, formatFull, formatSignedDecimal, formatSignedPercent } from '@/lib/format'
import type { PeriodComparisonConfig } from './config'
import { comparePeriods, usesChurn } from './periodComparison'
import { lastDate } from '../overview/shared/series'
import { useKept } from '../overview/shared/useKept'

/**
 * One daily figure for the dashboard's range against a baseline - the period before it, or dates the
 * widget names. Network-wide, from the daily series (`periodComparison.ts` has the arithmetic).
 *
 * The change is shown in neutral ink, never green or red: more removals is not good news, and more
 * adds is not bad, so a colour would assert a judgement the figure does not carry.
 */
const props = defineProps<WidgetViewProps<PeriodComparisonConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'change.periodComparison'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const churnMetric = computed(() => usesChurn(config.value.metric))

const changesQuery = useDailyChanges({ enabled: () => active.value && !churnMetric.value })
const churnQuery = useDailyChurn({ enabled: () => active.value && churnMetric.value })
const changes = useWidgetData(props, changesQuery, (raw) => (raw as Snapshot).changes ?? undefined)
const churn = useWidgetData(props, churnQuery, (raw) => (raw as Snapshot).churn ?? undefined)
const source = computed(() => (churnMetric.value ? churn : changes))

const keptChanges = useKept(changes)
const keptChurn = useKept(churn)
const populationPending = computed(() => config.value.metric === 'population'
  && !!keptChanges.value.value?.length && !keptChanges.value.value.some((day) => day.activeBindings != null))
const kept = computed(() => (churnMetric.value ? keptChurn : keptChanges))
const rows = computed(() => (kept.value.value.value ?? []) as Array<{ date: string }>)

const context = inject(DASHBOARD_CONTEXT, null)
const dataStart = computed(() => rows.value.reduce<string | null>((first, r) => (first === null || r.date < first ? r.date : first), null))
const dataThrough = computed(() => context?.dataThrough.value ?? lastDate(rows.value))

const current = computed(() => {
  if (dataStart.value === null || dataThrough.value === null) return null
  const r = resolveRange(props.lens.range, dataThrough.value)
  return { from: r.from ?? dataStart.value, to: r.to ?? dataThrough.value }
})

const result = computed(() =>
  current.value === null
    ? null
    : comparePeriods({
        config: config.value,
        current: current.value,
        rows: kept.value.value.value ?? [],
        dataStart: dataStart.value,
      }),
)

/** The figure's name and unit, in the reader's language. */
const metric = computed(() => ({
  label: t(`dashboard.cards.periodComparison.metric.${config.value.metric}.label`),
  unit: t(`dashboard.cards.periodComparison.metric.${config.value.metric}.unit`),
}))
const average = computed(() => config.value.aggregate === 'dailyAverage')
const digits = computed(() => (average.value ? 1 : 0))

function figure(value: number | null): string {
  if (value === null) return '—'
  return average.value ? formatDecimal(value, 1) : formatFull(value)
}

function days(p: { deliveredDays: number; calendarDays: number }): string {
  const n = formatFull(p.calendarDays)
  return p.deliveredDays === p.calendarDays
    ? t('dashboard.cards.periodComparison.days', { n }, p.calendarDays)
    : t('dashboard.cards.periodComparison.delivered', { delivered: formatFull(p.deliveredDays), n }, p.calendarDays)
}

/** How the figure is taken, written in lower case where the sentence needs it: Persian has no case to lower. */
const valueLabel = computed(() => {
  const key =
    config.value.metric === 'population'
      ? average.value
        ? 'populationAverage'
        : 'populationLast'
      : average.value
        ? 'flowAverage'
        : 'flowTotal'
  return t(`dashboard.cards.periodComparison.value.${key}`)
})

const caption = computed(() =>
  t('dashboard.cards.periodComparison.caption', {
    metric: metric.value.label,
    value: valueLabel.value,
    baseline: t(`dashboard.cards.periodComparison.against.${config.value.baseline === 'previous' ? 'previous' : 'custom'}`),
  }),
)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="kept.updating.value">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">{{ caption }}</p>

    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="kept.loading.value"
      :is-error="source.isError.value"
      :error="source.error.value"
      :is-empty="!kept.loading.value && (rows.length === 0 || populationPending)"
      :empty-message="t(populationPending ? 'charts.awaitingVerification' : 'dashboard.cards.days.noFiles')"
      min-height="6rem"
      gap="none"
      @retry="source.refetch()"
    >
      <div v-if="result" class="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
        <div>
          <p class="text-2xs text-[var(--c-text-muted)]"><DateText :value="result.current.from" :to="result.current.to" /> · {{ days(result.current) }}</p>
          <p class="tabular text-2xl font-semibold tracking-tight">{{ figure(result.current.value) }}</p>
          <p class="text-2xs text-[var(--c-text-muted)]">{{ metric.unit }}</p>
        </div>

        <Notice v-if="result.unavailable">{{ result.unavailable }}</Notice>

        <dl v-else-if="result.baseline" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
          <dt class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.periodComparison.baseline') }}</dt>
          <dd class="tabular">
            {{ figure(result.baseline.value) }}
            <span class="block text-2xs text-[var(--c-text-muted)]"><DateText :value="result.baseline.from" :to="result.baseline.to" /> · {{ days(result.baseline) }}</span>
          </dd>
          <template v-if="config.change !== 'percent'">
            <dt class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.periodComparison.change') }}</dt>
            <dd class="tabular font-medium">{{ result.absolute === null ? '—' : formatSignedDecimal(result.absolute, digits) }}</dd>
          </template>
          <template v-if="config.change !== 'absolute'">
            <dt class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.periodComparison.changePercent') }}</dt>
            <dd class="tabular font-medium">
              <template v-if="result.percent !== null">{{ formatSignedPercent(result.percent, 1) }}</template>
              <span v-else class="font-normal text-[var(--c-text-muted)]">{{ t('dashboard.cards.periodComparison.noPercent') }}</span>
            </dd>
          </template>
        </dl>
      </div>
    </AsyncBoundary>

    <p v-if="result?.uneven" class="shrink-0 text-2xs text-[var(--c-warning-text)]">
      {{ t('dashboard.cards.periodComparison.uneven') }}
    </p>
  </div>
</template>
