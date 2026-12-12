<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatBytes, formatFull, formatPercent } from '@/lib/format'
import { percent, stats, type Sample } from './monitor'
import TrendChart from './TrendChart.vue'
import SnapshotPanel from './SnapshotPanel.vue'

const { t } = useI18n()
const windowMinutes = ref('15')
const metric = ref('cpu')
const ranges = computed(() => ['5','15','30','60'].map(value => ({
  value, label: t('analysis.minutes', { n: formatFull(Number(value)) }),
})))
const metrics = computed(() => ['cpu','ram','working','managed','threads'].map(value => ({
  value, label: t(`monitor.${value}`),
})))
const ratio = computed(() => ['cpu','ram'].includes(metric.value))
const format = (n: number) => ratio.value ? formatPercent(n) : metric.value === 'threads' ? formatFull(Math.round(n)) : formatBytes(n)
function series(history: Sample[], at: string) {
  const cutoff = Date.parse(at) - Number(windowMinutes.value) * 60000
  const points = history.filter(p => Date.parse(p.at) >= cutoff).map(p => ({
    at: p.at,
    value: metric.value === 'cpu' ? p.cpuPercent : metric.value === 'ram' ? p.memory && percent(p.memory)
      : metric.value === 'working' ? p.workingSet : metric.value === 'managed' ? p.managedBytes : p.threads,
  }))
  return { points, summary: stats(points.map(p => p.value)) }
}
</script>

<template>
  <SnapshotPanel v-slot="{ snapshot }" :title="t('monitor.analysis')">
    <Card v-for="{ points, summary } in [series(snapshot.history, snapshot.at)]" :key="snapshot.runtime.startedAt"
      :title="t('analysis.trend')" :subtitle="t('analysis.period')">
      <template #actions>
        <SegmentedControl v-model="windowMinutes" :options="ranges" :label="t('analysis.window')" />
      </template>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl v-model="metric" :options="metrics" :label="t('analysis.metric')" />
        <span v-if="points.length" class="text-xs text-[var(--c-text-secondary)]">
          <DateText :value="points[0]?.at" as="time" /> – <DateText :value="points.at(-1)?.at" as="time" />
          · {{ t('analysis.samples', { n: formatFull(points.length) }) }}
        </span>
      </div>
      <template v-if="summary">
        <dl class="my-5 grid grid-cols-4 gap-3">
          <div v-for="key in (['min','mean','p95','max'] as const)" :key="key">
            <dt class="text-xs text-[var(--c-text-secondary)]">{{ t(`analysis.${key}`) }}</dt>
            <dd class="tabular mt-1 text-lg font-semibold"><bdi>{{ format(summary[key]) }}</bdi></dd>
          </div>
        </dl>
        <TrendChart :points="points" :label="t(`monitor.${metric}`)" :format="format" :percent="ratio" />
      </template>
      <p v-else class="py-12 text-center text-sm">{{ t('analysis.waiting') }}</p>
      <p class="mt-3 text-xs text-[var(--c-text-secondary)]">{{ t(`analysis.${metric}`) }}</p>
    </Card>
  </SnapshotPanel>
</template>
