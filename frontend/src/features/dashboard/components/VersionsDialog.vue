<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDashboardVersions, type DashboardVersion, type VersionCard } from '@/api/dashboards'
import Button from '@/design-system/Button.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { formatFull } from '@/lib/format'
import { cardTitle, listed } from '../registry/words'

/**
 * The last versions of a dashboard (IM-03): when each was saved, by whom, and what it changed. A mistaken save is no longer
 * final: an earlier one can be looked at first, on the page itself, and brought back as a new version.
 */
const props = defineProps<{ open: boolean; dashboardId: number; revision: number }>()
const emit = defineEmits<{ close: []; look: [revision: number] }>()
const { t } = useI18n()
const versions = useDashboardVersions(() => props.dashboardId, () => props.open)

const columns = computed<DataColumn[]>(() => [
  { key: 'version', label: t('versions.one'), rowHeader: true, nowrap: true },
  { key: 'saved', label: t('versions.saved'), nowrap: true },
  { key: 'what', label: t('versions.what'), flexible: true },
  { key: 'action', label: t('common.actions') },
])
const cards = (list: VersionCard[]) => listed(list.map(cardTitle))
function what(v: DashboardVersion): string {
  if (v.restoredFrom) return t('versions.restoredFrom', { n: formatFull(v.restoredFrom) })
  const parts = [
    v.added.length && t('versions.added', { cards: cards(v.added) }),
    v.removed.length && t('versions.removed', { cards: cards(v.removed) }),
    v.changed.length && t('versions.changed', { cards: cards(v.changed) }),
    v.moved && t('versions.moved', { n: formatFull(v.moved) }, v.moved),
    v.details && t('versions.details'),
  ].filter(Boolean)
  return parts.length ? parts.join(' ') : t('versions.first')
}
</script>

<template>
  <Modal :open="open" size="lg" :title="t('versions.title')" :description="t('versions.text', { n: formatFull(versions.data.value?.kept ?? 15) })" @close="emit('close')">
    <DataTable
      :columns="columns" :label="t('versions.title')" :rows="versions.data.value?.versions ?? []" :row-key="(v) => v.revision" compact two-lines
      :loading="versions.isPending.value" :failed="versions.isError.value" :error="versions.error.value" @retry="versions.refetch()"
    >
      <template #cell="{ row: v, column }">
        <template v-if="column.key === 'version'">{{ formatFull(v.revision) }}</template>
        <template v-else-if="column.key === 'saved'">
          <DateText :value="v.savedAt" as="datetime" />
          <p class="text-xs text-[var(--c-text-muted)]"><bdi>{{ v.savedBy }}</bdi></p>
        </template>
        <span v-else-if="column.key === 'what'" class="text-pretty">{{ what(v) }}</span>
        <StatusBadge v-else-if="v.revision === revision" compact :dot="false">{{ t('versions.current') }}</StatusBadge>
        <Button v-else size="sm" @click="emit('look', v.revision)">{{ t('versions.look') }}</Button>
      </template>
    </DataTable>
    <template #actions>
      <Button variant="ghost" @click="emit('close')">{{ t('common.close') }}</Button>
    </template>
  </Modal>
</template>
