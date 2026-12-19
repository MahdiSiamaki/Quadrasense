<script setup lang="ts">
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import { useI18n } from 'vue-i18n'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import DateText from '@/design-system/DateText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import {
  formatBytes,
  formatDuration,
  formatFull,
  formatTimeLeft,
} from '@/lib/format'
import { isRunning, isTerminal, type ImportJobSummary, type StageDuration } from '@/api/imports'
import { estimateImport } from '@/lib/import-estimate'

const { t } = useI18n()

/**
 * Import history.
 *
 * Column order follows how the row is actually read: what day is this, what happened to it,
 * how much came in, when. The file name is the widest column and comes first because it is
 * what an operator recognises, but the business date is what they are usually looking for —
 * so it sits immediately beside it rather than at the far end of the row.
 *
 * A superseded row is dimmed rather than hidden. A day that was imported twice is a fact worth
 * being able to see; hiding the earlier attempt would make the history disagree with itself.
 */
const props = defineProps<{
  rows: ImportJobSummary[]
  /** Each source's usual stage times; a running row's Finished cell says roughly when. */
  typicals?: Record<string, StageDuration[] | undefined>
}>()

// Coarse on purpose: a list read at a glance needs the minute, not the second.
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 15_000)))
onBeforeUnmount(() => clearInterval(timer))

/** "about 12 min left" for a running row, or null when there is nothing to estimate from. */
function timeLeft(row: ImportJobSummary): string | null {
  if (!isRunning(row.status)) return null
  const estimate = estimateImport(row, null, props.typicals?.[row.sourceCode], now.value)
  if (!estimate) return null
  return estimate.overdue ? t('screens.imports.takingLongerThanUsual') : formatTimeLeft(estimate.msLeft)
}

const columns = computed<DataColumn[]>(() => [
  { key: 'file', label: t('dashboard.cards.recentImports.column.file'), rowHeader: true, flexible: true },
  { key: 'day', label: t('dashboard.widget.options.day') },
  { key: 'status', label: t('dashboard.cards.risk.list.column.status') },
  { key: 'imported', label: t('screens.imports.imported'), numeric: true },
  { key: 'duration', label: t('screens.imports.took'), numeric: true },
  { key: 'finished', label: t('dashboard.cards.recentImports.column.finished'), numeric: true },
])
</script>

<template>
  <DataTable :label="t('screens.imports.importHistory')" compact two-lines
    :columns="columns" :rows="rows" :row-key="row => row.jobId"
    :detail-label="row => t('importTable.details', { file: row.originalFileName, id: row.jobId })"
    :empty-message="t('screens.imports.noImportsMatchTheseFilters')">
    <template #cell="{ row, column }">
      <div v-if="column.key === 'file'" class="leading-tight">
        <bdi class="truncate-name" :title="row.originalFileName">{{ row.originalFileName }}</bdi>
        <span v-if="!row.isEffective && row.status === 'Completed'" class="block text-xs leading-tight text-[var(--c-text-secondary)]">
          {{ t('screens.imports.oldRevision') }}
        </span>
      </div>
      <div v-else-if="column.key === 'day'" class="leading-tight"><DateText :value="row.businessDate" /></div>
      <StatusBadge v-else-if="column.key === 'status'" :status="row.status" compact />
      <div v-else-if="column.key === 'imported'" class="leading-tight whitespace-nowrap">
        {{ formatFull(row.rowsInserted) }}
        <span v-if="row.rowsInvalid > 0" class="block text-xs leading-tight text-[var(--c-warning-text)]">
          {{ t('importTable.quarantined', { n: formatFull(row.rowsInvalid) }) }}
        </span>
      </div>
      <div v-else-if="column.key === 'duration'" class="leading-tight">{{ formatDuration(row.durationMs) }}</div>
      <div v-else-if="row.finishedAt" class="leading-tight"><DateText :value="row.finishedAt" as="relative" /></div>
      <!-- A plain span cannot be named (ARIA): the dash is seen and the words are read. -->
      <span v-else-if="isTerminal(row.status)"><span aria-hidden="true">—</span><span class="sr-only">{{ t('screens.imports.finishedWhenWasNotRecorded') }}</span></span>
      <span v-else class="text-xs leading-tight text-[var(--c-text-secondary)]">{{ timeLeft(row) ?? t('screens.imports.notFinished') }}</span>
    </template>
    <template #detail="{ row }">
      <dl class="grid grid-cols-3 gap-x-4 gap-y-3">
        <div><dt>{{ t('importTable.input') }}</dt><dd class="tabular text-sm">{{ formatFull(row.rowsInput) }}</dd></div>
        <div><dt>{{ t('imports.status.Quarantined') }}</dt><dd class="tabular text-sm">{{ formatFull(row.rowsInvalid) }}</dd></div>
        <div><dt>{{ t('importTable.source') }}</dt><dd class="text-sm"><bdi>{{ row.sourceCode }}</bdi></dd></div>
        <div><dt>{{ t('importTable.size') }}</dt><dd class="tabular text-sm">{{ formatBytes(row.fileBytes) }}</dd></div>
        <div><dt>{{ t('importTable.revision') }}</dt><dd class="tabular text-sm">{{ formatFull(row.revision) }}</dd></div>
        <div><dt>{{ t('importTable.attempt') }}</dt><dd class="tabular text-sm">{{ formatFull(row.attempt) }}</dd></div>
        <div><dt>{{ t('importTable.uploaded') }}</dt><dd class="text-sm"><DateText :value="row.createdAt" as="datetime" /></dd></div>
      </dl>
      <p v-if="!row.finishedAt && isTerminal(row.status)" class="mt-2 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.imports.finishedWhenWasNotRecorded') }}
      </p>
      <RouterLink :to="'/imports/' + row.jobId" class="mt-2 inline-flex min-h-6 items-center gap-2 font-medium text-[var(--c-accent)] hover:underline">
        {{ t('importTable.open') }} <bdi>{{ row.originalFileName }}</bdi>
      </RouterLink>
    </template>
  </DataTable>
</template>
