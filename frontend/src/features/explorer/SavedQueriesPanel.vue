<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SAVED_KEY, type SavedQuery } from '@/api/explorer'
import Modal from '@/design-system/Modal.vue'
import GrantList from '@/features/sharing/GrantList.vue'
import { formatFull } from '@/lib/format'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'

const { t } = useI18n()

/**
 * My Queries: the signed-in person's saved queries, and under them those others shared with them (IM-10). Sharing hands
 * over the question: it runs with the permissions of whoever runs it, and only its author can change it.
 *
 * Each is a definition. Running one runs it now, against today's data and today's permissions -
 * a query saved while its owner could see SIMs is refused, with the reason, once they cannot.
 */
const props = defineProps<{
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

const lists = computed(() => {
  const all = props.saved ?? []
  const others = all.filter((q) => q.sharedBy)
  return [
    { key: 'mine', label: t('savedQueries.mine'), rows: all.filter((q) => !q.sharedBy) },
    { key: 'others', label: t('savedQueries.others'), rows: others },
  ].filter((l) => l.key === 'mine' || l.rows.length)
})
const sharing = ref<SavedQuery | null>(null)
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
    <div v-for="list in lists" :key="list.key" class="relative overflow-x-auto" :class="{ 'border-t': list.key === 'others' }">
      <h2 v-if="lists.length > 1" class="px-4 pt-3 pb-1 text-sm font-semibold">{{ list.label }}</h2>
      <DataTable
        :label="lists.length > 1 ? list.label : t('screens.explorer.myQueries')"
        :rows="list.rows"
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
            <bdi v-if="q.sharedBy" class="block text-xs text-[var(--c-text-muted)]">{{ t('savedQueries.by', { person: q.sharedBy }) }}</bdi>
            <span v-else-if="q.sharedWith" class="block text-xs text-[var(--c-text-muted)]">{{ t('savedQueries.sharedWith', { n: formatFull(q.sharedWith) }) }}</span>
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
              <Button v-if="!q.sharedBy" size="sm" @click="emit('edit', q)">{{ t('actions.edit') }}</Button>
              <Button v-if="!q.sharedBy" size="sm" variant="ghost" @click="sharing = q">{{ t('actions.share') }}</Button>
              <Button size="sm" variant="ghost" @click="emit('duplicate', q)">{{ t('actions.duplicate') }}</Button>
              <Button v-if="!q.sharedBy" size="sm" variant="ghost" @click="emit('rename', q)">{{ t('actions.rename') }}</Button>
              <Button v-if="!q.sharedBy" size="sm" variant="ghost" @click="emit('remove', q)">{{ t('screens.roles.delete') }}</Button>
            </div>
          </td>
        </template>
      </DataTable>
    </div>
  </AsyncBoundary>
  <Modal :open="sharing !== null" size="lg" :title="t('savedQueries.shareTitle', { name: sharing?.name ?? '' })" @close="sharing = null">
    <div v-if="sharing" class="flex flex-col gap-4 text-sm">
      <p class="text-xs text-[var(--c-text-secondary)]">{{ t('savedQueries.what') }}</p>
      <GrantList :path="`/api/v1/explorer/saved/${sharing.id}`" :touched="[[...SAVED_KEY]]" open />
    </div>
    <template #actions><Button variant="primary" @click="sharing = null">{{ t('actions.done') }}</Button></template>
  </Modal>
</template>
