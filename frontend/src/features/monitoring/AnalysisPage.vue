<script setup lang="ts">
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import Field from '@/design-system/Field.vue'
import Select from '@/design-system/Select.vue'
import Notice from '@/design-system/Notice.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '@/design-system/Card.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { formatBytes, formatDecimal, formatDuration, formatFull, formatPercent } from '@/lib/format'
import { recent, refreshes, useArchive, type MetricResult } from './archive'
import RefreshControls from './RefreshControls.vue'
import PeriodField from '@/design-system/PeriodField.vue'
import { useArchivePeriod } from './useArchivePeriod'
import Checkbox from '@/design-system/Checkbox.vue'
import RecordingState from './RecordingState.vue'
import LogDownload from './LogDownload.vue'
import TrendChart from './TrendChart.vue'

const { t } = useI18n()
const period = ref(recent(60))
const { selection, presets, parameters } = useArchivePeriod(period)
const interval = ref('15')
const metric = ref('cpu')
const metrics = ['cpu', 'ram', 'working', 'managed', 'threads', 'disk', 'apiFree', 'originalsFree']
useFilterAddress({ ...parameters, metric: param(metric, metrics) })
const chips = computed(() => [
  period.value.currentOnly && { text: t('archive.current'), remove: () => { period.value.currentOnly = false } },
])
const fields = computed(() => ({ metric: metric.value }))
const { data, isPlaceholderData, isFetching, isPending, isError, error, refetch, dataUpdatedAt } =
  useArchive<MetricResult>('history', period, fields, interval)
const result = computed(() => data.value?.result)
const summary = computed(() => result.value?.summary)
// While changing metric, keep the old values in their own units.
const displayed = computed(() => (data.value?.request as { metric?: string } | undefined)?.metric ?? metric.value)
const ratio = computed(() => ['cpu', 'ram', 'disk'].includes(displayed.value))
const low = computed(() => displayed.value.endsWith('Free'))
const label = (key: string) => metrics.indexOf(key) < 5 ? t(`monitor.${key}`) : t(`archive.${key}`)
const hint = computed(() => metrics.indexOf(displayed.value) < 5
  ? t(`analysis.${displayed.value}`) : t(displayed.value === 'disk' ? 'archive.diskHint' : 'archive.spaceHint'))
const format = (n: number | null) => n == null ? '—' : ratio.value ? formatPercent(n)
  : displayed.value === 'threads' ? formatDecimal(n, Number.isInteger(n) ? 0 : 1) : formatBytes(n)
</script>

<template>
  <RefreshControls v-model="interval" :busy="isFetching" :manual-only="!refreshes(period)"
      :at="dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined" @refresh="refetch()" />
  <FilterBar :chips="chips">
    <Field v-slot="{ control }" :label="t('analysis.window')">
      <PeriodField v-bind="control" v-model="selection" :presets="presets" times />
    </Field>
    <Field v-slot="{ control }" :label="t('analysis.metric')">
      <Select v-bind="control" v-model="metric">
        <option v-for="key in metrics" :key="key" :value="key">{{ label(key) }}</option>
      </Select>
    </Field>
    <template #check><Checkbox v-model="period.currentOnly" :label="t('archive.current')" /></template>
  </FilterBar>
  <RecordingState v-if="data" :recording="data.recording" :range="data.request.range" />
  <FilterResults :count="summary?.count" :pending="isPlaceholderData" :failed="isError" :revision="dataUpdatedAt" />
  <Notice v-if="data && isError" tone="danger">{{ t('monitor.stale') }}</Notice>
  <AsyncBoundary :is-loading="isPending" :is-error="isError && !data" :error="error"
    :is-empty="!summary?.count" :empty-message="t('archive.noData')" @retry="refetch()">
    <Card v-if="data && result && summary" :title="label(displayed)" :class="{ 'opacity-60': isPlaceholderData }" :subtitle="hint">
      <template #actions>
        <div class="flex items-center gap-3">
        <span class="text-xs text-[var(--c-text-secondary)]">
          {{ t('analysis.samples', { n: formatFull(summary.count) }) }} · {{ t('archive.runs', { n: formatFull(summary.instances) }) }}
        </span>
          <LogDownload history :count="result.points.length" :query="data.request" :disabled="isFetching || isError || isPlaceholderData" />
        </div>
      </template>
      <dl class="mb-5 grid grid-cols-5 gap-3">
        <div v-for="key in (['min','mean','p95','max','previousMean'] as const)" :key="key">
          <dt class="text-xs text-[var(--c-text-secondary)]">
            {{ key === 'previousMean' ? t('archive.previous') : t(`analysis.${key}`) }}
            <HelpTip article="monitoring" v-if="key === 'previousMean'" :label="t('archive.previous')" :text="t('archive.compare')" />
          </dt>
          <dd class="tabular mt-1 text-lg font-semibold"><bdi>{{ format(summary[key]) }}</bdi></dd>
        </div>
      </dl>
      <div class="flex flex-wrap items-center gap-4 text-xs text-[var(--c-text-secondary)]">
        <span>{{ t('archive.observed') }} · <DateText :value="summary.firstAt" as="datetime" /> – <DateText :value="summary.lastAt" as="datetime" /></span>
        <span class="ms-auto">{{ t('archive.bucket', { n: formatDuration(result.bucketSeconds * 1000) }) }}</span>
      </div>
      <TrendChart :result="result" :range="data.request.range" :label="label(displayed)" :format="format" :percent="ratio" :low="low" />
      <p class="mt-3 text-xs text-[var(--c-text-secondary)]">{{ t(low ? 'archive.detailsLow' : 'archive.details') }} {{ t('archive.gap') }}</p>
    </Card>
  </AsyncBoundary>
</template>
