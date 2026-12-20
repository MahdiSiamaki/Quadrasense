<script setup lang="ts">
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useDailyChanges } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import ChangeTimeSeries from '@/design-system/ChangeTimeSeries.vue'
import DateText from '@/design-system/DateText.vue'
import DayRuns from '@/design-system/DayRuns.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import { DASHBOARD_CONTEXT, type WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull } from '@/lib/format'
import type { ChangeDailyConfig } from './config'
import { cutToWindow, datesInWindow, lastDate, seriesGaps } from '../overview/shared/series'
import FlaggedDaysNote from '../overview/shared/FlaggedDaysNote.vue'
import { useFeedSources } from '../overview/shared/useFeedSources'
import PopulationTrendChart from '../overview/PopulationTrendChart.vue'
import { bucketTrend } from '../overview/populationTrend'
import { useKept } from '../overview/shared/useKept'

/**
 * File events for the dashboard's date range. An existing population selection gets its own plot.
 *
 * The missing-day footnote comes from the platform's calendar of expected days when the reader has
 * import.view, and otherwise from the holes in the series itself - never "every day was delivered"
 * without evidence.
 */
const props = defineProps<WidgetViewProps<ChangeDailyConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'change.daily'>

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = useDailyChanges({ enabled: active })
const changes = useWidgetData(props, query, (raw) => (raw as Snapshot).changes)
const { value: rows, loading, updating } = useKept(changes)

const feed = useFeedSources(props, {
  flagged: () => config.value.showFlagged !== false,
  missing: () => config.value.showMissing !== false,
  snapshot: (raw) => raw as Snapshot,
})

const context = inject(DASHBOARD_CONTEXT, null)
const dataThrough = computed(() => context?.dataThrough.value ?? lastDate(rows.value ?? []))
const window = computed(() => resolveRange(props.lens.range, dataThrough.value))
const shown = computed(() => cutToWindow(rows.value ?? [], window.value))
const whole = computed(() => window.value.from === null && window.value.to === null)

const coverage = computed(() => {
  const r = shown.value
  return r.length ? { from: r[0]!.date, to: r[r.length - 1]!.date, days: r.length } : null
})

const missing = computed(() => {
  if (config.value.showMissing === false || !coverage.value) return null
  const fromCalendar = feed.missingDays.value
  if (fromCalendar === null) return seriesGaps(shown.value)
  return whole.value ? fromCalendar : datesInWindow(fromCalendar, window.value)
})

const flaggedShown = computed(() => shown.value.filter((r) => feed.flagged.value.has(r.date)).length)

const population = computed(() => config.value.series.includes('cumulative'))
const activity = computed(() => config.value.series.filter((s) => s !== 'cumulative'))
const activityPending = computed(() => activity.value.length === 1 && activity.value[0] === 'ineffective'
  && !shown.value.some((day) => day.ineffective != null))
const buckets = computed(() => bucketTrend(shown.value, 'day', feed.flagged.value))
const reading = computed(() => t(population.value
  ? activity.value.length ? 'dashboard.cards.daily.reading.both' : 'dashboard.cards.trend.caption'
  : 'dashboard.cards.daily.reading.flow'))
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      <template v-if="coverage"><I18nT keypath="dashboard.cards.daily.coverage" :plural="coverage.days" scope="global">
          <template #n>{{ formatFull(coverage.days) }}</template>
          <template #dates><DateText :value="coverage.from" :to="coverage.to" /></template>
        </I18nT>{{ ' ' }}</template>{{ reading }}
    </p>

    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="changes.isError.value"
      :error="changes.error.value"
      :is-empty="!loading && shown.length === 0"
      :empty-message="t((rows?.length ?? 0) === 0 ? 'dashboard.cards.days.noFiles' : 'dashboard.cards.days.noDay')"
      min-height="12rem"
      gap="none"
      @retry="changes.refetch()"
    >
      <div data-card-plot class="relative flex min-h-0 flex-1 gap-4 transition-opacity duration-150" :class="updating ? 'opacity-70' : ''">
        <div v-if="activity.length" class="min-w-0 flex-1">
          <p v-if="activityPending" class="text-xs text-[var(--c-text-muted)]">{{ t('charts.awaitingVerification') }}</p>
          <ChangeTimeSeries
            v-else
            :data="shown"
            :flagged="feed.flagged.value"
            :series="activity"
            :chart="config.chart"
            :zoom-start="whole && !population ? 66 : 0"
            height="100%"
          />
        </div>
        <div v-if="population" class="min-w-0 flex-1">
          <PopulationTrendChart
            v-if="buckets.some((b) => b.value !== null)"
            :buckets="buckets"
            grain="day"
            chart="line"
            :flagged="feed.flagged.value"
          />
          <p v-else class="text-xs text-[var(--c-text-muted)]">{{ t('charts.awaitingVerification') }}</p>
        </div>
      </div>
    </AsyncBoundary>

    <div v-if="coverage && (missing !== null || flaggedShown > 0)" class="shrink-0 space-y-1.5 text-2xs text-[var(--c-text-muted)]">
      <p v-if="missing !== null">
        <I18nT v-if="missing.length" keypath="dashboard.cards.days.missing.byDay" :plural="missing.length" scope="global">
          <template #count>
            <strong>{{ t('dashboard.cards.days.missing.count', { n: formatFull(missing.length) }, missing.length) }}</strong>
          </template>
          <template #days><DayRuns :days="missing" /></template>
        </I18nT>
        <template v-else>{{ t('dashboard.cards.days.missing.none') }}</template>
      </p>
      <FlaggedDaysNote :days="flaggedShown" />
    </div>
  </div>
</template>
