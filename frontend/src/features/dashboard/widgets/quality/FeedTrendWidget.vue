<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { CHECK_LABELS, useFeedQuality } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import { DASHBOARD_CONTEXT, type WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatPercent } from '@/lib/format'
import type { FeedTrendConfig } from './config'
import FeedTrendChart from './FeedTrendChart.vue'
import { checkCount, checkRate } from './feedTrend'
import { cutToWindow, lastDate } from '../overview/shared/series'
import { useKept } from '../overview/shared/useKept'

/**
 * Each daily file's feed-quality checks over the dashboard's range - shifted IMEIs, SIMs with several
 * numbers, malformed IMEIs, unknown-device rows - as rates against the monitor's flagging line, or as
 * row counts. The data-quality page's day-by-day judgement, drawn over time.
 */
const props = defineProps<WidgetViewProps<FeedTrendConfig>>()
const { t } = useI18n()

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = useFeedQuality({ enabled: active })
const feed = useWidgetData(props, query, (raw) => (raw as SnapshotData<'quality.feedTrend'>).feedQuality)
const { value: data, loading, updating } = useKept(feed)

const context = inject(DASHBOARD_CONTEXT, null)
const all = computed(() => data.value?.days ?? [])
const window = computed(() => resolveRange(props.lens.range, context?.dataThrough.value ?? lastDate(all.value)))
const shown = computed(() => cutToWindow(all.value, window.value))
const whole = computed(() => window.value.from === null && window.value.to === null)
const flaggedShown = computed(() => shown.value.filter((d) => d.flagged).length)

/** The note under the card: what the shading and the dashed lines are, where the chart draws them. */
const footerKey = computed(() => {
  const c = config.value
  if (c.display !== 'chart') return 'table'
  return c.measure === 'rate' && c.showReference ? 'chartReference' : 'chart'
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      <I18nT v-if="data" keypath="dashboard.cards.feedTrend.caption" scope="global">
        <template #dates><DateText :value="data.reference.from" :to="data.reference.to" /></template>
        <template #multiplier>{{ formatFull(data.reference.multiplier) }}</template>
      </I18nT>
      <template v-else>{{ t('dashboard.cards.feedTrend.captionPlain') }}</template>
      <template v-if="config.measure === 'count'">{{ ' ' + t('dashboard.cards.feedTrend.countedInRows') }}</template>
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="feed.isError.value"
      :error="feed.error.value"
      :is-empty="!loading && shown.length === 0"
      :empty-message="t(all.length === 0 ? 'dashboard.cards.feedTrend.noDays' : 'dashboard.cards.feedTrend.noDayInRange')"
      min-height="10rem"
      gap="none"
      @retry="feed.refetch()"
    >
      <div v-if="config.display === 'chart'" data-card-plot class="relative min-h-0 flex-1">
        <FeedTrendChart
          :days="shown"
          :response="data"
          :checks="config.checks"
          :measure="config.measure"
          :show-reference="config.showReference"
          :zoom-start="whole ? 50 : 0"
          height="100%"
        />
      </div>
      <div v-else class="relative min-h-0 flex-1 overflow-auto">
        <DataTable
          :label="t('dashboard.titles.feedQuality')"
          :rows="[...shown].reverse()"
          :row-key="d => d.date"
          compact
          :row-tone="d => d.flagged ? 'warning' : undefined"
        >
          <template #headers>
            <th scope="col" class="font-medium">{{ t('dashboard.cards.feedTrend.day') }}</th>
            <th v-for="c in config.checks" :key="c" scope="col" class="text-end font-medium">{{ CHECK_LABELS[c] }}</th>
          </template>
          <template #cells="{ row: d }">
            <td class="tabular whitespace-nowrap">
              <DateText :value="d.date" /><span v-if="d.flagged" class="sr-only">{{ ' ' + t('dashboard.cards.feedTrend.flagged') }}</span>
            </td>
            <td v-for="c in config.checks" :key="c" class="tabular text-end">
              <template v-if="config.measure === 'rate'">{{ checkRate(d, c) === null ? '—' : formatPercent(checkRate(d, c)! * 100, 2) }}</template>
              <template v-else>{{ formatFull(checkCount(d, c)) }}</template>
            </td>
          </template>
        </DataTable>
      </div>
    </AsyncBoundary>
    <p v-if="shown.length" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      {{ t(`dashboard.cards.feedTrend.footer.${footerKey}`, { flagged: formatFull(flaggedShown), n: formatFull(shown.length) }, shown.length) }}
    </p>
  </div>
</template>
