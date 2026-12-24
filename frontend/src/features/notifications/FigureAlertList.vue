<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFigureAlerts, useRemoveAlert, type FigureAlert } from '@/api/alerts'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import ConfirmDialog from '@/features/dashboard/components/ConfirmDialog.vue'
import { useSegmentNames } from '@/features/dashboard/composables/segmentNames'
import { metricSpec } from '@/features/dashboard/widgets/overview/kpiMetrics'
import { formatFull } from '@/lib/format'
import { figure, filterWords, ruleWords } from './figure'
import FigureAlertDialog from './FigureAlertDialog.vue'

/** The figures a person asked to be told about (NF-14). They are asked for on the figure's own card, and kept here. */
const { t } = useI18n()
const list = useFigureAlerts()
const remove = useRemoveAlert()
useSegmentNames(() => !!list.data.value?.alerts.some((a) => a.filter.segment))

const columns = computed<DataColumn[]>(() => [
  { key: 'figure', label: t('alerts.figure'), rowHeader: true, flexible: true },
  { key: 'rule', label: t('alerts.whenIt') },
  { key: 'now', label: t('alerts.now'), numeric: true, nowrap: true },
  { key: 'told', label: t('alerts.told'), nowrap: true },
  { key: 'actions', label: t('screens.explorer.actions') },
])
const editing = ref<FigureAlert | null>(null)
const removing = ref<FigureAlert | null>(null)
async function onRemove() {
  const id = removing.value!.id
  removing.value = null
  await remove.mutateAsync(id).catch(() => undefined)
}
</script>

<template>
  <Card flush :title="t('alerts.list')" :subtitle="t('alerts.listText', { n: formatFull(list.data.value?.most ?? 20) })">
    <DataTable
      :columns="columns" :label="t('alerts.list')" :rows="list.data.value?.alerts ?? []" :row-key="(a) => a.id" two-lines
      :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" :empty-message="t('alerts.none')" @retry="list.refetch()"
    >
      <template #cell="{ row: a, column }">
        <template v-if="column.key === 'figure'">
          {{ metricSpec(a.metric).label }}
          <p v-if="filterWords(a.filter)" class="text-xs font-normal text-[var(--c-text-muted)]">{{ filterWords(a.filter) }}</p>
        </template>
        <template v-else-if="column.key === 'rule'">{{ ruleWords(a) }}</template>
        <template v-else-if="column.key === 'now'">{{ a.now === null ? '—' : figure(a.metric, a.now) }}</template>
        <DateText v-else-if="column.key === 'told'" :value="a.told?.day ?? null" :empty="t('alerts.notYet')" />
        <span v-else class="inline-flex gap-1.5">
          <Button size="sm" @click="editing = a">{{ t('actions.edit') }}</Button>
          <Button size="sm" variant="ghost" @click="removing = a">{{ t('actions.remove') }}</Button>
        </span>
      </template>
    </DataTable>
    <FigureAlertDialog :open="editing !== null" :metrics="editing ? [editing.metric] : []" :filter="editing?.filter ?? {}" :alert="editing" @close="editing = null" />
    <ConfirmDialog
      :open="removing !== null" :title="t('alerts.removeTitle')" :message="removing ? t('alerts.removeText', { figure: metricSpec(removing.metric).label, rule: ruleWords(removing) }) : ''"
      :confirm-label="t('actions.remove')" :cancel-label="t('actions.cancel')" danger @close="removing = null" @confirm="onRemove"
    />
  </Card>
</template>
