<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { statusLabel } from '@/api/imports'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { useImportHistory } from '@/features/imports/useImportQueries'
import { formatDateTimeBoth, formatFull, isolated } from '@/lib/format'
import type { RecentImportsConfig } from './config'
import { useKept } from '../overview/shared/useKept'

/**
 * The newest import jobs, optionally of one source or in chosen states - the Import Center's history,
 * shortened. It polls while a listed job is still running, as the Import Center does.
 */
const props = defineProps<WidgetViewProps<RecentImportsConfig>>()
const { t } = useI18n()

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const query = useImportHistory(
  () => ({
    source: config.value.source === 'any' ? undefined : config.value.source,
    status: config.value.statuses.length ? config.value.statuses.join(',') : undefined,
    page: 1,
    pageSize: config.value.limit,
  }),
  { enabled: active },
)
const history = useWidgetData(props, query, (raw) => (raw as SnapshotData<'ops.recentImports'>).page)
const { value: page, loading, updating } = useKept(history)

/** Which files are listed: a source code keeps its own direction, and a state is named as its badge names it. */
const caption = computed(() => {
  const { source, statuses } = config.value
  const files =
    source === 'any' ? t('dashboard.cards.recentImports.everySource') : t('dashboard.cards.recentImports.sourceFiles', { source: isolated(source) })
  const what = statuses.length
    ? t('dashboard.cards.recentImports.inStates', { source: files, states: statuses.map(statusLabel).join(t('lists.separator')) }, statuses.length)
    : files
  return t('dashboard.cards.recentImports.caption', { what })
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">{{ caption }}</p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="history.isError.value"
      :error="history.error.value"
      :is-empty="!loading && (page?.items.length ?? 0) === 0"
      :empty-message="t('dashboard.cards.recentImports.empty')"
      min-height="6rem"
      gap="none"
      @retry="history.refetch()"
    >
      <div class="min-h-0 flex-1">
        <table class="w-full text-xs">
          <thead class="bg-[var(--c-surface-sunken)] text-start text-xs text-[var(--c-text-muted)]">
            <tr>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.recentImports.column.file') }}</th>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.recentImports.column.day') }}</th>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.recentImports.column.status') }}</th>
              <th scope="col" class="wide-cell px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.recentImports.column.rowsIn') }}</th>
              <th scope="col" class="wide-cell px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.recentImports.column.finished') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in page?.items ?? []" :key="row.jobId" class="border-t" :class="row.isEffective ? '' : 'text-[var(--c-text-muted)]'">
              <td class="max-w-[16rem] px-2 py-1.5">
                <RouterLink
                  v-if="mode === 'view'"
                  :to="`/imports/${row.jobId}`"
                  class="block font-medium hover:text-[var(--c-accent)] hover:underline"
                  :title="row.originalFileName"
                >
                  <bdi class="truncate-name">{{ row.originalFileName }}</bdi>
                </RouterLink>
                <bdi v-else class="truncate-name font-medium" :title="row.originalFileName">{{ row.originalFileName }}</bdi>
                <span class="text-xs text-[var(--c-text-muted)]"
                  ><bdi>{{ row.sourceCode }}</bdi
                  ><template v-if="!row.isEffective && row.status === 'Completed'">{{ ' · ' + t('dashboard.cards.recentImports.superseded') }}</template></span
                >
              </td>
              <td class="tabular px-2 py-1.5 whitespace-nowrap"><DateText :value="row.businessDate" /></td>
              <td class="px-2 py-1.5 whitespace-nowrap"><StatusBadge :status="row.status" /></td>
              <td class="wide-cell tabular px-2 py-1.5 text-end">{{ formatFull(row.rowsInput) }}</td>
              <td class="wide-cell tabular px-2 py-1.5 text-end whitespace-nowrap" :title="row.finishedAt ? formatDateTimeBoth(row.finishedAt) : undefined">
                <DateText :value="row.finishedAt" as="relative" empty="—" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AsyncBoundary>
    <p v-if="page" class="shrink-0 text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.recentImports.shown', { shown: formatFull(page.items.length), n: formatFull(page.total) }) }}
      <RouterLink v-if="mode === 'view'" to="/imports" class="text-[var(--c-accent)] hover:underline">{{ t('dashboard.cards.ops.importCenter') }}</RouterLink>
    </p>
  </div>
</template>
