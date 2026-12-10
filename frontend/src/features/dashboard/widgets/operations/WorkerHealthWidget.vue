<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useFreshness, useWorkerHealth } from '@/features/imports/useImportQueries'
import { formatFull } from '@/lib/format'
import type { WorkerHealthConfig } from './config'

/**
 * The import workers: how many are alive, what they hold, whether a lease has gone stale, and -
 * optionally - whether the dashboard's figures are waiting for a run of queued files to land.
 */
const props = defineProps<WidgetViewProps<WorkerHealthConfig>>()
const { t } = useI18n()
type Snapshot = SnapshotData<'ops.workerHealth'>

const active = useQueryActive(props)
const healthQuery = useWorkerHealth({ enabled: active })
const freshnessQuery = useFreshness({ enabled: () => active.value && props.instance.config.showPendingRebuild })
const health = useWidgetData(props, healthQuery, (raw) => (raw as Snapshot).workerHealth)
const freshness = useWidgetData(props, freshnessQuery, (raw) => (raw as Snapshot).freshness)

const h = computed(() => health.data.value)
const pendingSince = computed(() => freshness.data.value?.find((f) => f.sourceCode === 'SQM')?.dashboardPendingSince ?? null)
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
    <div v-if="h" class="flex h-full flex-col gap-1.5 overflow-auto text-xs">
      <p class="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <span
          class="size-2 shrink-0 rounded-full"
          :class="h.stalled ? 'bg-[var(--c-danger)]' : h.activeWorkers > 0 ? 'bg-[var(--c-success)]' : 'bg-[var(--c-text-muted)]'"
          aria-hidden="true"
        />
        <span>{{ t('dashboard.cards.workerHealth.alive', { n: formatFull(h.activeWorkers) }, h.activeWorkers) }}</span>
      </p>
      <p v-if="h.stalled" class="text-[var(--c-danger-text)]" role="status">{{ t('dashboard.cards.workerHealth.stalled') }}</p>
      <p v-if="h.storeReachable === false" class="text-[var(--c-warning-text)]" role="status">{{ t('dashboard.cards.workerHealth.paused') }}</p>
      <p class="tabular text-[var(--c-text-secondary)]">
        {{ t('dashboard.cards.ops.running', { n: formatFull(h.running) }) }} · {{ t('dashboard.cards.ops.queued', { n: formatFull(h.queued) }) }}
        <I18nT v-if="h.oldestQueuedAt" keypath="dashboard.cards.workerHealth.oldest" scope="global">
          <template #time><DateText :value="h.oldestQueuedAt" as="relative" /></template>
        </I18nT>
      </p>
      <p v-if="h.staleLeases > 0" class="text-[var(--c-warning-text)]">
        {{ t('dashboard.cards.workerHealth.staleLeases', { n: formatFull(h.staleLeases) }, h.staleLeases) }}
      </p>
      <p v-if="h.workerHostedInApi" class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.workerHealth.inApi') }}</p>
      <p v-if="instance.config.showPendingRebuild && pendingSince" class="text-[var(--c-warning-text)]">
        <I18nT keypath="dashboard.cards.workerHealth.pendingRebuild" scope="global">
          <template #time><DateText :value="pendingSince" as="datetime" /></template>
        </I18nT>
      </p>
    </div>
  </AsyncBoundary>
</template>
