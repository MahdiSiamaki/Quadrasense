<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { useI18n } from 'vue-i18n'
import type { SavedQuery } from '@/api/explorer'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'

const { t } = useI18n()

/**
 * My Queries: the signed-in person's saved queries, and nobody else's.
 *
 * Each is a definition. Running one runs it now, against today's data and today's permissions -
 * a query saved while its owner could see SIMs is refused, with the reason, once they cannot.
 */
defineProps<{
  saved: SavedQuery[] | undefined
  isLoading: boolean
  isError: boolean
  error: unknown
  /** The one loaded in the builder, if any. */
  currentId: number | null
}>()

const emit = defineEmits<{
  run: [query: SavedQuery]
  edit: [query: SavedQuery]
  duplicate: [query: SavedQuery]
  rename: [query: SavedQuery]
  remove: [query: SavedQuery]
  retry: []
}>()
</script>

<template>
  <AsyncBoundary
    :is-loading="isLoading"
    :is-error="isError"
    :error="error"
    :is-empty="(saved?.length ?? 0) === 0"
    :empty-message="t('screens.explorer.noSavedQueriesYetBuildOneThen')"
    @retry="emit('retry')"
  >
    <!-- relative: the hidden "Actions" label stays inside the scroll box (tests/unit/lib/scrollBoxes.spec.ts). -->
    <div class="relative overflow-x-auto">
      <DataTable
        :label="t('screens.explorer.myQueries')"
        :rows="saved ?? []"
        :row-key="q => q.id"
        compact
        two-lines
        :selected="q => currentId === q.id"
      >
        <template #headers>
          <th scope="col" class="font-medium">{{ t('dashboard.naming.name') }}</th>
          <th scope="col" class="font-medium">{{ t('screens.explorer.reads') }}</th>
          <th scope="col" class="font-medium">{{ t('screens.explorer.changed') }}</th>
          <th scope="col" class="font-medium"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
        </template>
        <template #cells="{ row: q }">
          <td>
            <span class="block font-medium"><bdi>{{ q.name }}</bdi></span>
            <span v-if="q.description" class="block text-xs text-[var(--c-text-muted)]"><bdi>{{ q.description }}</bdi></span>
          </td>
          <td class="text-xs text-[var(--c-text-secondary)]">
            {{ q.query.dataset === 'Events' ? t('phrases.events') : t('dashboard.lens.units.bindings') }}
            <template v-if="(q.query.groupBy?.length ?? 0)> 0 || (q.query.measures?.length ?? 0)> 0"> · {{ t('screens.explorer.grouped') }}</template>
          </td>
          <td class="tabular text-xs whitespace-nowrap text-[var(--c-text-secondary)]">
            <DateText :value="q.updatedAt" as="datetime" />
          </td>
          <td>
            <div class="flex flex-wrap justify-end gap-1">
              <Button size="sm" variant="primary" @click="emit('run', q)">{{ t('dashboard.cards.run.run') }}</Button>
              <Button size="sm" @click="emit('edit', q)">{{ t('actions.edit') }}</Button>
              <Button size="sm" variant="ghost" @click="emit('duplicate', q)">{{ t('actions.duplicate') }}</Button>
              <Button size="sm" variant="ghost" @click="emit('rename', q)">{{ t('actions.rename') }}</Button>
              <Button size="sm" variant="ghost" @click="emit('remove', q)">{{ t('screens.roles.delete') }}</Button>
            </div>
          </td>
        </template>
      </DataTable>
    </div>
  </AsyncBoundary>
</template>
