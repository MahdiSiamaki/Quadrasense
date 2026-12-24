<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { columnLabel, riskReason, type RiskColumn, type RiskListResult, type RiskRow } from '@/api/risk'
import Button from '@/design-system/Button.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { useCaseMarks } from '@/api/cases'
import CaseActions from '@/features/cases/CaseActions.vue'
import CaseMark from '@/features/cases/CaseMark.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'
import RiskLevelBadge from './RiskLevelBadge.vue'
import RiskMeasure from './RiskMeasure.vue'
import { riskColumns } from './riskColumns'

const props = defineProps<{ page: RiskListResult; compact?: boolean; label: string }>()
const emit = defineEmits<{ drill: [identifier: string]; history: [identifier: string] }>()
const { t } = useI18n()
const { can } = useAuth()

// The cases and watches of the rows on this page, asked for once. A masked row names nobody, so it can have neither.
const subjects = computed(() => props.page.rows.filter((r) => r.drillable).map((r) => ({ kind: props.page.kind, value: r.key })))
const marks = useCaseMarks(subjects, () => !props.page.masked && can(Permission.CaseView))
const markOf = (row: RiskRow) => marks.data.value?.marks.find((m) => m.subject.value === row.key) ?? null

const layout = computed(() => riskColumns(props.page, !!props.compact))
const columns = computed<DataColumn[]>(() => [
  { key: 'level', label: t(props.page.view === 'risk' ? 'dashboard.cards.risk.overview.column.level' : 'dashboard.cards.risk.list.column.status') },
  { key: 'key', label: t('riskTable.' + props.page.kind), rowHeader: true },
  ...(props.page.kind === 'imei' ? [{ key: 'device', label: t('riskTable.device'), flexible: true }] : []),
  ...layout.value.shown.map(key => ({
    key, label: t('riskTable.' + (key.endsWith('Raw') ? 'raw' : key)), numeric: key !== 'lastChange',
  })),
])

// Two masked identifiers can look identical. An offset identifies a row only
// within this answer, so clear all disclosures when the answer changes.
const revision = ref(0)
const rows = computed(() => props.page.rows.map((row, index) => ({ ...row, index })))
const copied = shallowRef<{ row: RiskRow; ok: boolean }>()
watch(() => props.page, () => { revision.value++; copied.value = undefined })

function device(row: RiskRow) {
  return deviceName(row.values.brand, row.values.model) ?? '—'
}
function measureLabel(column: RiskColumn) {
  if (column.name === 'addDays30') return t('riskTable.days30')
  if (column.name === 'maxSimsOneDay30') return t('riskTable.peak')
  if (column.name === 'imeis7Raw' || column.name === 'deviceType') return t('riskTable.' + column.name)
  return columnLabel(column)
}
async function copy(row: RiskRow) {
  if (!row.drillable || props.page.masked) return
  try {
    await navigator.clipboard.writeText(row.key)
    copied.value = { row, ok: true }
  } catch {
    copied.value = { row, ok: false }
  }
}
</script>

<template>
  <DataTable :columns="columns" :label="label" :rows="rows" :row-key="r => r.index" :reset-key="revision"
    :sort="{ key: layout.sort, direction: 'descending' }" compact :two-lines="page.kind !== 'msisdn'"
    :detail-label="r => t('riskTable.details', { id: r.key, row: formatFull(r.index + 1) })">
    <template #cell="{ row, column }">
      <template v-if="column.key === 'level'">
        <span v-if="page.view === 'risk'" class="flex flex-wrap items-center gap-1">
          <RiskLevelBadge :level="row.level" compact />
          <StatusBadge v-if="row.isNew" tone="accent" :dot="false" compact>{{ t('riskLists.new') }}</StatusBadge>
          <CaseMark v-if="markOf(row)" :mark="markOf(row)!" />
        </span>
        <span v-else class="block text-xs leading-tight text-[var(--c-text-secondary)]">
          {{ t(row.assessable ? 'dashboard.cards.risk.list.overBeforeScreens' : 'dashboard.cards.risk.list.mostlySetAside') }}
        </span>
      </template>
      <template v-else-if="column.key === 'key'">
        <Button v-if="row.drillable && !page.masked" variant="link" class="px-0! text-sm!" @click="emit('drill', row.key)">
          <IdentifierText :value="row.key" />
        </Button>
        <IdentifierText v-else :value="row.key" />
      </template>
      <div v-else-if="column.key === 'device'" class="leading-tight">
        <bdi class="truncate-name block! w-fit">{{ device(row) }}</bdi>
        <bdi class="truncate-name block! w-fit text-xs leading-tight text-[var(--c-text-secondary)]">{{ row.values.deviceType ?? '—' }}</bdi>
      </div>
      <DateText v-else-if="column.key === 'lastChange'" :value="row.values.lastChange as string | null" />
      <span v-else-if="column.key === 'addDays30' && typeof row.values.addDays30 === 'number'">
        {{ t('riskTable.of30', { n: formatFull(row.values.addDays30) }) }}
      </span>
      <div v-else class="leading-tight" :class="{ 'font-semibold': layout.sort === column.key }">
        <RiskMeasure :value="row.values[column.key]" type="Number" />
        <span v-if="column.key === 'maxImeisOneDay30' && typeof row.values.maxDay30 === 'string'"
          class="block text-xs leading-tight text-[var(--c-text-secondary)]"><DateText :value="row.values.maxDay30" /></span>
      </div>
    </template>
    <template #detail="{ row }">
      <div class="grid gap-6 ps-8 text-sm" :class="{ 'grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]': !compact && layout.details.length }">
        <div>
          <h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('riskTable.why') }}</h3>
          <ul class="mt-2 flex list-disc flex-col gap-1.5 ps-4">
            <li v-for="reason in row.reasons" :key="reason.rule">{{ riskReason(reason) }}</li>
          </ul>
          <div v-if="row.drillable && !page.masked" class="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" @click="emit('history', row.key)">{{ t('riskTable.history') }}</Button>
            <Button size="sm" variant="ghost" @click="copy(row)">{{ t(`riskTable.copy${page.kind}`) }}</Button>
            <CaseActions :subject="{ kind: page.kind, value: row.key }" :origin="{ source: 'risk', rule: page.rule }" :mark="markOf(row)" />
            <span aria-live="polite">{{ copied?.row === row ? t(copied.ok ? 'riskTable.copied' : 'riskTable.failed') : '' }}</span>
          </div>
        </div>
        <dl class="grid grid-cols-2 content-start gap-x-6">
          <div v-for="c in layout.details" :key="c.name" class="flex min-h-8 items-center justify-between gap-2 border-b">
            <dt class="max-w-[65%] shrink-0 text-xs text-[var(--c-text-secondary)]">{{ measureLabel(c) }}</dt>
            <dd class="tabular min-w-0 text-end">
              <IdentifierText v-if="c.name === 'tac' && typeof row.values.tac === 'string'" :value="row.values.tac" />
              <template v-else-if="Array.isArray(row.values[c.name])">
                <IdentifierText v-for="tag in row.values[c.name] as string[]" :key="tag" :value="tag" class="ms-1" />
              </template>
              <bdi v-else><RiskMeasure :value="row.values[c.name]" :type="c.type" /></bdi>
            </dd>
          </div>
        </dl>
      </div>
    </template>
  </DataTable>
</template>
