<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useMachineSimList, useMachineSims } from '@/api/planning'
import { useCaseMarks } from '@/api/cases'
import BarChart from '@/design-system/BarChart.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Icon from '@/design-system/Icon.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseActions from '@/features/cases/CaseActions.vue'
import CaseMark from '@/features/cases/CaseMark.vue'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import { formatFull, formatMonth, formatPercent } from '@/lib/format'

/**
 * SIMs made for machines that settled in a phone (NF-03): how many, since when, from what to what, and which.
 *
 * A SIM's first device does not say what it was made for - people put an ordinary data SIM into a modem first - but its
 * neighbours do: numbers are given out in series, and in a machine series nearly every SIM has only ever been in machines.
 */
const props = defineProps<{ run: number }>()
const { t } = useI18n()
const { can } = useAuth()
const sims = useMachineSims(() => props.run)
const data = computed(() => sims.data.value)
const page = ref(1)
const list = useMachineSimList(() => ({ runId: props.run, page: page.value, pageSize: 25 }), () => can(Permission.LookupImsi))
const rows = computed(() => list.data.value?.rows ?? [])
const marks = useCaseMarks(() => rows.value.map((r) => ({ kind: 'imsi' as const, value: r.imsi })), () => !list.data.value?.masked && can(Permission.CaseView))
const markOf = (imsi: string) => marks.data.value?.marks.find((m) => m.subject.value === imsi) ?? null
const months = computed(() => (data.value?.months ?? []).map((m) => ({ key: formatMonth(m.month), count: m.moved, percent: 0 })))
const columns = computed<DataColumn[]>(() => [
  { key: 'imsi', label: t('dashboard.cards.risk.list.kind.imsi'), rowHeader: true },
  { key: 'machine', label: t('machineSims.from'), flexible: true },
  { key: 'phone', label: t('machineSims.to'), flexible: true },
  { key: 'since', label: t('machineSims.since'), nowrap: true },
  { key: 'case', label: t('qualityTrend.case') },
])
const asking = ref(false)
</script>

<template>
  <Card v-if="data" :title="t('machineSims.title')" :subtitle="t('machineSims.subtitle', { n: formatFull(data.minimumDays) })" flush>
    <template v-if="can(Permission.LookupImsi) && can(Permission.DataExport)" #actions>
      <Button size="sm" :disabled="!list.data.value?.total || list.data.value.masked" @click="asking = true"><Icon name="download" :size="15" />{{ t('dashboard.page.export') }}</Button>
    </template>
    <div class="grid gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)]">
      <div>
        <p class="tabular text-2xl font-semibold">{{ formatFull(data.moved) }}</p>
        <p class="tabular text-xs text-[var(--c-text-secondary)]">{{ t('machineSims.of', { n: formatFull(data.sims), share: formatPercent((100 * data.moved) / data.sims) }) }}</p>
        <p class="mt-3 max-w-prose text-2xs text-pretty text-[var(--c-text-muted)]">{{ t('machineSims.how', { share: formatPercent(data.seriesShare, 0), n: formatFull(data.series) }) }}</p>
        <p class="mt-2 max-w-prose text-2xs text-pretty text-[var(--c-text-muted)]">{{ t('machineSims.note') }}</p>
      </div>
      <div>
        <h3 class="text-xs font-semibold">{{ t('machineSims.months') }}</h3>
        <BarChart :data="months" :horizontal="false" height="11rem" :unit="t('dashboard.cards.risk.deviceTypes.unit.sims')" :show-percent="false" />
      </div>
      <div class="flex flex-col gap-4">
        <DataTable :label="t('machineSims.kinds')" :rows="data.kinds" :row-key="(k) => k.kind" compact>
          <template #headers>
            <th scope="col" class="font-medium">{{ t('machineSims.kinds') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('machineSims.inPhones') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('machineSims.all') }}</th>
          </template>
          <template #cells="{ row: k }">
            <td>{{ t(`machineSims.kind.${k.kind}`) }}</td>
            <td class="tabular text-end font-medium">{{ formatFull(k.moved) }}</td>
            <td class="tabular text-end text-[var(--c-text-secondary)]">{{ formatFull(k.sims) }}</td>
          </template>
        </DataTable>
        <DataTable :label="t('machineSims.moves')" :rows="data.moves" :row-key="(m) => m.from + m.to" compact>
          <template #headers>
            <th scope="col" class="font-medium">{{ t('machineSims.moves') }}</th>
            <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.risk.deviceTypes.unit.sims') }}</th>
          </template>
          <template #cells="{ row: m }">
            <td><bdi>{{ m.from }}</bdi> <Icon name="next" :size="12" class="inline text-[var(--c-text-muted)]" /> <bdi>{{ m.to }}</bdi></td>
            <td class="tabular text-end">{{ formatFull(m.sims) }}</td>
          </template>
        </DataTable>
      </div>
    </div>
    <template v-if="can(Permission.LookupImsi)">
      <div class="relative overflow-x-auto border-t">
        <DataTable
          :columns="columns" :label="t('machineSims.list')" :rows="rows" :row-key="(r) => r.imsi" compact two-lines :detail-label="(r) => t('riskTable.details', { id: r.imsi, row: '' })" :reset-key="page"
          :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" @retry="list.refetch()"
        >
          <template #cell="{ row: r, column }">
            <span v-if="column.key === 'imsi'" class="tabular"><IdentifierText :value="r.imsi" /></span>
            <bdi v-else-if="column.key === 'machine'" class="truncate-name block! w-fit">{{ r.machine }}</bdi>
            <bdi v-else-if="column.key === 'phone'" class="truncate-name block! w-fit">{{ r.phone }}</bdi>
            <template v-else-if="column.key === 'since'">
              <DateText :value="r.since" /><p class="text-2xs text-[var(--c-text-muted)]">{{ t('cases.evidence.stay', { n: formatFull(r.days) }, r.days) }}</p>
            </template>
            <CaseMark v-else-if="markOf(r.imsi)" :mark="markOf(r.imsi)!" />
          </template>
          <template #detail="{ row: r }">
            <div class="flex flex-wrap items-center gap-2 ps-8"><CaseActions :subject="{ kind: 'imsi', value: r.imsi }" :origin="{ source: 'machineSim' }" :mark="markOf(r.imsi)" /></div>
          </template>
        </DataTable>
      </div>
      <Pagination v-if="list.data.value" :page="page" :page-size="25" :total="list.data.value.total" :loading="list.isFetching.value" @update:page="page = $event" />
    </template>
  </Card>
  <IdentifierExportDialog
    v-if="list.data.value" :open="asking" :request="{ source: 'machineSims', runId: run }" :subject="{ source: 'machineSims' }" :identifiers="['imsi']" :rows="list.data.value.total" file-name="machine-sims.csv"
    @close="asking = false"
  />
</template>
