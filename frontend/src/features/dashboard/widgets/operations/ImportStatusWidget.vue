<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useFreshness, useWorkerHealth } from '@/features/imports/useImportQueries'
import { formatDateTimeBoth, formatFull } from '@/lib/format'
import type { ImportStatusConfig } from './config'

/**
 * The import pipeline in one line: running, queued or idle, what failed in the last day, and when a
 * daily file last landed. Says "stalled" in words when work is waiting and no worker is alive.
 */
const props = defineProps<WidgetViewProps<ImportStatusConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'ops.importStatus'>

const active = useQueryActive(props)
const healthQuery = useWorkerHealth({ enabled: active })
const freshnessQuery = useFreshness({ enabled: active })
const health = useWidgetData(props, healthQuery, (raw) => (raw as Snapshot).workerHealth)
const freshness = useWidgetData(props, freshnessQuery, (raw) => (raw as Snapshot).freshness)

const h = computed(() => health.data.value)
const sqm = computed(() => freshness.data.value?.find((f) => f.sourceCode === 'SQM') ?? null)

const headline = computed(() => {
  const x = h.value
  if (!x) return { text: '…', tone: 'var(--c-text)' }
  if (x.stalled) return { text: t('dashboard.cards.importStatus.stalled'), tone: 'var(--c-danger-text)' }
  if (x.running > 0) return { text: t('dashboard.cards.ops.running', { n: formatFull(x.running) }), tone: 'var(--c-text)' }
  if (x.queued > 0) return { text: t('dashboard.cards.ops.queued', { n: formatFull(x.queued) }), tone: 'var(--c-text)' }
  return { text: t('dashboard.cards.importStatus.idle'), tone: 'var(--c-text)' }
})
</script>

<template>
  <AsyncBoundary
    class="h-full"
    :is-loading="health.isPending.value"
    :is-error="health.isError.value"
    :error="health.error.value"
    min-height="3rem"
    gap="none"
    @retry="health.refetch()"
  >
    <div v-if="h" class="flex h-full flex-col gap-1 overflow-auto">
      <p class="text-lg font-semibold tracking-tight" :style="{ color: headline.tone }">{{ headline.text }}</p>
      <Notice v-if="h.stalled" tone="danger">{{ t('dashboard.cards.importStatus.stalledNote') }}</Notice>
      <p class="tabular text-xs text-[var(--c-text-secondary)]">
        {{ t('dashboard.cards.ops.queued', { n: formatFull(h.queued) }) }} · {{ t('dashboard.cards.ops.retrying', { n: formatFull(h.retrying) }) }} ·
        <span :class="h.failedLast24Hours > 0 ? 'text-[var(--c-danger-text)]' : ''">{{
          t('dashboard.cards.ops.failedDay', { n: formatFull(h.failedLast24Hours) })
        }}</span>
      </p>
      <p v-if="sqm?.latestImportedAt" class="text-2xs text-[var(--c-text-muted)]" :title="formatDateTimeBoth(sqm.latestImportedAt)">
        <I18nT keypath="dashboard.cards.importStatus.lastFile" scope="global">
          <template #time><DateText :value="sqm.latestImportedAt" as="relative" /></template>
        </I18nT>
      </p>
    </div>
  </AsyncBoundary>
</template>
