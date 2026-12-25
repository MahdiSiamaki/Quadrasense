<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useDeleteSegment, useModelTags, useSaveSegment, useSegments, type Segment } from '@/api/catalogue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Sparkline from '@/design-system/Sparkline.vue'
import ActionMenu from '@/features/dashboard/components/ActionMenu.vue'
import ConfirmDialog from '@/features/dashboard/components/ConfirmDialog.vue'
import NameDialog from '@/features/dashboard/components/NameDialog.vue'
import { formatFull, formatPercent } from '@/lib/format'
import { filterText } from './modelFilter'

/** Groups of models people save from the catalogue's filters (NF-10), with how many are on the network and how that moves. */
const { t } = useI18n()
const list = useSegments()
const tags = useModelTags()
const save = useSaveSegment()
const remove = useDeleteSegment()

const ticked = ref<number[]>([])
const tick = (id: number, on: boolean) => { ticked.value = on ? [...ticked.value, id].slice(-2) : ticked.value.filter((x) => x !== id) }
const renaming = ref<Segment | null>(null)
const deleting = ref<Segment | null>(null)
async function rename(named: { name: string; description: string }) {
  if (!renaming.value) return
  try {
    await save.mutateAsync({ id: renaming.value.id, filter: renaming.value.filter, ...named })
    renaming.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}
const ACTIONS = computed(() => [{ key: 'rename', label: t('segments.edit') }, { key: 'delete', label: t('screens.roles.delete'), danger: true }])
function act(key: string, segment: Segment) {
  save.reset()
  if (key === 'rename') renaming.value = segment
  else deleting.value = segment
}
const columns = computed<DataColumn[]>(() => [
  { key: 'tick', label: t('segments.compare') },
  { key: 'name', label: t('segments.name'), rowHeader: true },
  { key: 'what', label: t('segments.what') },
  { key: 'models', label: t('segments.models'), numeric: true, nowrap: true },
  { key: 'bindings', label: t('dashboard.lens.units.bindings'), numeric: true, nowrap: true },
  { key: 'share', label: t('segments.share'), numeric: true, nowrap: true },
  { key: 'trend', label: t('segments.trend') },
  { key: 'actions', label: t('screens.explorer.actions'), numeric: true },
])
</script>

<template>
  <AsyncBoundary
    :is-loading="list.isPending.value" :is-error="list.isError.value" :error="list.error.value" min-height="12rem"
    :is-empty="list.data.value?.length === 0" :empty-message="t('segments.none')" @retry="list.refetch()"
  >
    <Card v-if="list.data.value" flush>
      <header class="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <p class="text-xs text-[var(--c-text-secondary)]">{{ t('segments.compareHint') }}</p>
        <Button :disabled="ticked.length !== 2" @click="$router.push(`/devices/segments/compare?first=${ticked[0]}&second=${ticked[1]}`)">{{ t('segments.compare') }}</Button>
      </header>
      <div class="relative overflow-x-auto">
        <DataTable :columns="columns" :label="t('segments.tab')" :rows="list.data.value" :row-key="(s) => s.id" two-lines>
          <template #headers>
            <th scope="col"><span class="sr-only">{{ t('segments.compare') }}</span></th>
            <th v-for="c in columns.slice(1, -1)" :key="c.key" scope="col" class="font-medium" :class="{ 'text-end': c.numeric }">{{ c.label }}</th>
            <th scope="col"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
          </template>
          <template #cell="{ row: s, column }">
            <Checkbox v-if="column.key === 'tick'" :model-value="ticked.includes(s.id)" :aria-label="s.name" @update:model-value="tick(s.id, $event)" />
            <template v-else-if="column.key === 'name'">
              <RouterLink :to="`/devices?segment=${s.id}`" class="font-medium text-[var(--c-accent)] hover:underline"><bdi>{{ s.name }}</bdi></RouterLink>
              <span class="block text-2xs font-normal text-[var(--c-text-muted)]">
                <I18nT keypath="segments.by" scope="global"><template #person><bdi>{{ s.author }}</bdi></template><template #day><DateText :value="s.updatedAt" /></template></I18nT>
              </span>
            </template>
            <template v-else-if="column.key === 'what'">
              <span class="text-xs text-[var(--c-text-secondary)]">{{ filterText(s.filter, tags.data.value) }}</span>
              <bdi v-if="s.description" class="block w-fit text-2xs text-[var(--c-text-muted)]">{{ s.description }}</bdi>
            </template>
            <template v-else-if="column.key === 'models'">{{ formatFull(s.models) }}</template>
            <template v-else-if="column.key === 'bindings'">{{ formatFull(s.bindings) }}</template>
            <template v-else-if="column.key === 'share'">{{ formatPercent(s.sharePercent) }}</template>
            <Sparkline v-else-if="column.key === 'trend'" :values="s.trend" :label="t('segments.trendLabel', { n: formatFull(s.trend.length) })" />
            <ActionMenu v-else-if="s.canChange" class="ms-auto w-fit" :label="t('segments.actions', { name: s.name })" :items="ACTIONS" @select="act($event, s)" />
          </template>
        </DataTable>
      </div>
    </Card>
  </AsyncBoundary>
  <NameDialog
    :open="renaming !== null" :title="t('segments.edit')" :initial-name="renaming?.name ?? ''" :initial-description="renaming?.description" :submit-label="t('actions.save')" :busy="save.isPending.value" :error="save.error.value"
    @close="renaming = null" @submit="rename"
  />
  <ConfirmDialog
    danger :open="deleting !== null" :title="t('segments.delete', { name: deleting?.name ?? '' })" :message="t('segments.deleteText', { n: formatFull(deleting?.usedBy ?? 0) }, deleting?.usedBy ?? 0)"
    :confirm-label="t('screens.roles.delete')" :cancel-label="t('actions.cancel')" @close="deleting = null" @confirm="remove.mutate(deleting!.id); deleting = null"
  />
</template>
