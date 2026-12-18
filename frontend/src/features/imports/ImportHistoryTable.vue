<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import DateText from '@/design-system/DateText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import {
  formatBytes,
  formatDateTimeBoth,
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
</script>

<template>
  <div class="overflow-x-auto">
    <table class="w-full border-collapse text-sm">
      <thead>
        <tr class="border-b text-start text-xs text-[var(--c-text-muted)]">
          <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.recentImports.column.file') }}</th>
          <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.widget.options.day') }}</th>
          <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.cards.recentImports.column.rowsIn') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.imports.imported') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('imports.status.Quarantined') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.imports.took') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.cards.recentImports.column.finished') }}</th>
        </tr>
      </thead>

      <tbody>
        <tr
          v-for="row in rows"
          :key="row.jobId"
          class="border-b last:border-0 hover:bg-[var(--c-surface-hover)]"
          :class="row.isEffective ? '' : 'text-[var(--c-text-muted)]'"
        >
          <td class="max-w-[22rem] px-3 py-2">
            <RouterLink
              :to="`/imports/${row.jobId}`"
              class="block font-medium text-[var(--c-text)] hover:text-[var(--c-accent)] hover:underline"
              :title="row.originalFileName"
            >
              <bdi class="truncate-name">{{ row.originalFileName }}</bdi>
            </RouterLink>
            <span class="text-2xs text-[var(--c-text-muted)]">
              <bdi>{{ row.sourceCode }}</bdi> · {{ formatBytes(row.fileBytes) }}
              <template v-if="row.revision > 1"> · {{ t('screens.imports.revisionNumber', { revision: formatFull(row.revision) }) }}</template>
              <template v-if="!row.isEffective && row.status === 'Completed'"> · {{ t('screens.imports.oldRevision') }}</template>
            </span>
          </td>

          <td class="tabular px-3 py-2 whitespace-nowrap"><DateText :value="row.businessDate" /></td>

          <td class="px-3 py-2">
            <StatusBadge :status="row.status" />
            <span
              v-if="row.attempt > 1"
              class="ms-1 text-2xs text-[var(--c-text-muted)]"
            >
              {{ t('screens.imports.attemptNumber', { attempt: formatFull(row.attempt) }) }}
            </span>
          </td>

          <td class="tabular px-3 py-2 text-end">{{ formatFull(row.rowsInput) }}</td>
          <td class="tabular px-3 py-2 text-end">{{ formatFull(row.rowsInserted) }}</td>

          <td class="tabular px-3 py-2 text-end">
            <span :class="row.rowsInvalid > 0 ? 'text-[var(--c-warning-text)]' : ''">
              {{ row.rowsInvalid > 0 ? formatFull(row.rowsInvalid) : '—' }}
            </span>
          </td>

          <td class="tabular px-3 py-2 text-end whitespace-nowrap">
            {{ formatDuration(row.durationMs) }}
          </td>

          <!-- A queued or running job has not finished: its upload time here made it look done. -->
          <td
            v-if="row.finishedAt"
            class="px-3 py-2 text-end whitespace-nowrap"
            :title="formatDateTimeBoth(row.finishedAt)"
          >
            <DateText :value="row.finishedAt" as="relative" />
          </td>
          <!-- Finished, with no time kept: the dump and the files loaded before the platform. They
               read "Not finished" beside a Completed badge until 2026-10-25. -->
          <td
            v-else-if="isTerminal(row.status)"
            class="px-3 py-2 text-end whitespace-nowrap text-[var(--c-text-muted)]"
            :title="t('screens.imports.finishedWhenWasNotRecorded')"
          >
            —
          </td>
          <td
            v-else
            class="px-3 py-2 text-end whitespace-nowrap text-[var(--c-text-muted)]"
            :title="t('screens.imports.uploaded', { v0: formatDateTimeBoth(row.createdAt) })"
          >
            {{ timeLeft(row) ?? t('screens.imports.notFinished') }}
          </td>
        </tr>
      </tbody>
    </table>

    <p v-if="!rows.length" class="px-3 py-8 text-center text-sm text-[var(--c-text-muted)]">
      {{ t('screens.imports.noImportsMatchTheseFilters') }}
    </p>
  </div>
</template>
