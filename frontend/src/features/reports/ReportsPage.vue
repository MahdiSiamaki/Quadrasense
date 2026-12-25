<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReports } from '@/api/reports'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { formatFull, formatMonth, formatSigned, formatSignedPercent } from '@/lib/format'

/** The monthly reports (NF-15), newest first. */
const { t } = useI18n()
const list = useReports()
const columns = computed<DataColumn[]>(() => [
  { key: 'month', label: t('reports.column.month'), rowHeader: true, nowrap: true },
  { key: 'end', label: t('reports.column.end'), numeric: true },
  { key: 'change', label: t('reports.column.change'), numeric: true },
  { key: 'files', label: t('reports.column.files'), numeric: true },
  { key: 'flagged', label: t('reports.column.flagged'), numeric: true },
  { key: 'written', label: t('reports.column.written'), nowrap: true },
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('nav.reports')" :help="t('reports.help')" article="reports" />
    <Card flush :title="t('reports.list')" :subtitle="t('reports.listText')">
      <DataTable
        :columns="columns" :label="t('reports.list')" :rows="list.data.value ?? []" :row-key="(r) => r.month"
        :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" :empty-message="t('reports.none')" @retry="list.refetch()"
      >
        <template #cell="{ row: r, column }">
          <RouterLink v-if="column.key === 'month'" :to="`/reports/${r.month.slice(0, 7)}`" class="font-medium text-[var(--c-accent)] hover:underline">{{ formatMonth(r.month) }}</RouterLink>
          <template v-else-if="column.key === 'end'">{{ formatFull(r.activeBindings) }}</template>
          <template v-else-if="column.key === 'change'">{{ r.change === null ? '—' : `${formatSigned(r.change)} (${formatSignedPercent(r.percent!, 1)})` }}</template>
          <template v-else-if="column.key === 'files'">{{ t('reports.files', { n: formatFull(r.files), of: formatFull(r.expected) }) }}</template>
          <template v-else-if="column.key === 'flagged'">{{ formatFull(r.flaggedDays) }}</template>
          <DateText v-else :value="r.writtenAt" />
        </template>
      </DataTable>
    </Card>
  </div>
</template>
