<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCaseMarks } from '@/api/cases'
import { MOST_IDENTIFIERS, useIdentifierList, type ListedIdentifier } from '@/api/identifierLists'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Icon from '@/design-system/Icon.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Notice from '@/design-system/Notice.vue'
import Pagination from '@/design-system/Pagination.vue'
import PasteList from '@/design-system/PasteList.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseMark from '@/features/cases/CaseMark.vue'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'
import { readPasted } from '@/lib/pasted'
import { KIND_PERMISSION, readIdentifier, type Resolved } from './identifier'

/**
 * Up to a thousand identifiers in one lookup (IM-09): a line of answer for each, the ones found nowhere too, because
 * "not here" is an answer somebody asked for. What the lines say is what Details says, and one press opens it.
 */
const emit = defineEmits<{ open: [identifier: string] }>()
const { t } = useI18n()
const { can } = useAuth()

const text = ref('')
function read(one: string): Resolved | null {
  const r = readIdentifier(one, 'auto')
  const whole = r.ok && !r.resolved.prefix && (r.resolved.kind !== 'imsi' || r.resolved.value.length === 15)
  return whole && can(KIND_PERMISSION[r.resolved.kind]) ? r.resolved : null
}
const pasted = computed(() => readPasted(text.value, read, (r) => r.kind + r.value, MOST_IDENTIFIERS))

const lookup = useIdentifierList()
const answer = computed(() => lookup.data.value)
type Show = 'all' | 'found' | 'missing'
const show = ref<Show>('all')
const page = ref(1)
const PAGE = 50
function run() {
  if (!pasted.value.values.length) return
  show.value = 'all'
  page.value = 1
  lookup.mutate(pasted.value.values.map((r) => r.value))
}

const missing = computed(() => answer.value?.rows.filter((r) => !r.found).length ?? 0)
const SHOW = computed(() => {
  const all = answer.value?.rows.length ?? 0
  return [
    { value: 'all' as const, label: t('identifierList.all', { n: formatFull(all) }) },
    { value: 'found' as const, label: t('identifierList.found', { n: formatFull(all - missing.value) }) },
    { value: 'missing' as const, label: t('identifierList.missing', { n: formatFull(missing.value) }) },
  ]
})
const rows = computed(() => (answer.value?.rows ?? []).filter((r) => show.value === 'all' || r.found === (show.value === 'found')))
const shown = computed(() => rows.value.slice((page.value - 1) * PAGE, page.value * PAGE))
const marks = useCaseMarks(() => shown.value.filter((r) => r.found).map((r) => ({ kind: r.kind, value: r.value })), () => !answer.value?.masked && can(Permission.CaseView))
const markOf = (r: ListedIdentifier) => marks.data.value?.marks.find((m) => m.subject.value === r.value)

const columns = computed<DataColumn[]>(() => [
  { key: 'value', label: t('screens.explorer.identifier'), rowHeader: true },
  { key: 'kind', label: t('identifierList.kind') },
  { key: 'numbers', label: t('dashboard.widget.options.numbers'), numeric: true },
  { key: 'sims', label: t('dashboard.cards.risk.deviceTypes.unit.sims'), numeric: true },
  { key: 'handsets', label: t('dashboard.lens.units.handsets'), numeric: true },
  { key: 'device', label: t('identifierList.handset'), flexible: true },
  { key: 'last', label: t('screens.devices.lastChange'), nowrap: true },
  { key: 'case', label: t('qualityTrend.case') },
])
const kinds = computed(() => [...new Set((answer.value?.rows ?? []).map((r) => r.kind))])
const asking = ref(false)
</script>

<template>
  <div class="flex flex-col gap-5">
    <Card>
      <form class="flex flex-col gap-3" @submit.prevent="run">
        <PasteList
          v-model="text" :label="t('identifierList.label')" :hint="t('identifierList.hint', { n: formatFull(MOST_IDENTIFIERS) })" :pasted="pasted" :most="MOST_IDENTIFIERS"
          placeholder="0912 123 4001&#10;432111234000102&#10;35004012123441"
        />
        <div class="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" :disabled="!pasted.values.length" :pending="lookup.isPending.value">
            {{ pasted.values.length ? t('identifierList.run', { n: formatFull(pasted.values.length) }, pasted.values.length) : t('screens.audit.search') }}
          </Button>
          <p class="text-xs text-[var(--c-text-muted)]">{{ t('identifierList.audited') }}</p>
        </div>
      </form>
    </Card>
    <Notice v-if="lookup.isError.value" tone="danger">{{ (lookup.error.value as Error | null)?.message }}</Notice>
    <Card v-if="answer" flush>
      <header class="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <SegmentedControl :model-value="show" :options="SHOW" :label="t('filterBar.show')" @update:model-value="show = $event; page = 1" />
        <Button v-if="can(Permission.DataExport)" class="ms-auto" :disabled="answer.masked" @click="asking = true"><Icon name="download" :size="15" />{{ t('dashboard.page.export') }}</Button>
      </header>
      <div class="relative overflow-x-auto">
        <DataTable :columns="columns" :label="t('identifierList.results')" :rows="shown" :row-key="(r) => r.kind + r.value" :muted="(r) => !r.found" compact :empty-message="t('identifierList.none')">
          <template #cell="{ row: r, column }">
            <Button v-if="column.key === 'value' && r.found && !answer.masked" variant="link" class="px-0! text-sm!" @click="emit('open', r.value)"><IdentifierText :value="r.value" :kind="r.kind" /></Button>
            <span v-else-if="column.key === 'value'" class="tabular"><IdentifierText :value="r.value" :kind="r.kind" /></span>
            <span v-else-if="column.key === 'kind'" class="text-xs text-[var(--c-text-secondary)]">{{ t(`dashboard.cards.risk.list.kind.${r.kind}`) }}</span>
            <template v-else-if="!r.found"><template v-if="column.key === 'device'">{{ t('identifierList.notFound') }}</template></template>
            <template v-else-if="column.key === 'numbers' || column.key === 'sims' || column.key === 'handsets'">{{ formatFull(r[column.key]) }}</template>
            <bdi v-else-if="column.key === 'device'" class="truncate-name block! w-fit">{{ deviceName(r.brand, r.model) ?? '—' }}</bdi>
            <DateText v-else-if="column.key === 'last'" :value="r.lastChange" />
            <CaseMark v-else-if="markOf(r)" :mark="markOf(r)!" />
          </template>
        </DataTable>
      </div>
      <Pagination v-if="rows.length > PAGE" :page="page" :page-size="PAGE" :total="rows.length" :loading="false" @update:page="page = $event" />
    </Card>
    <IdentifierExportDialog
      v-if="answer" :open="asking" :request="{ source: 'list', identifiers: answer.rows.map((r) => r.value) }" :subject="{ source: 'list', count: answer.rows.length }" :identifiers="kinds" :rows="answer.rows.length" file-name="identifier-list.csv"
      @close="asking = false"
    />
  </div>
</template>
