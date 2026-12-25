<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useReading, type Reader, type ReadingFinding, type ReadingPerson } from '@/api/reading'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import Select from '@/design-system/Select.vue'
import Sparkline from '@/design-system/Sparkline.vue'
import MonitoringHeader from '@/features/monitoring/MonitoringHeader.vue'
import { roleName } from '@/i18n/service'
import { formatConjunction, formatDecimal, formatFull, formatPercent } from '@/lib/format'
import { handOver } from '@/lib/prefill'
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import ExplainFindingDialog from './ExplainFindingDialog.vue'
import WhoLookedCard from './WhoLookedCard.vue'

/**
 * Who looked at what (NF-25). Four things are worth a look: very many look-ups, odd hours, one identifier looked
 * up by many people, and a number on somebody's own account. Each is a reason to ask, not a finding against anybody.
 */
const { t } = useI18n()
const router = useRouter()
const days = ref('30')
useFilterAddress({ days: param(days, ['7', '30', '90']) })
const periods = computed(() => ['7', '30', '90'].map((n) => ({ value: n, label: t('logs.recent', { n: formatFull(Number(n)) }) })))
const reading = useReading(() => Number(days.value))
const data = computed(() => reading.data.value)

const explaining = ref<ReadingFinding | null>(null)
function say(f: ReadingFinding): string {
  const n = formatFull(f.lookups)
  if (f.signal === 'many') return t('reading.signals.many', { n, times: formatDecimal(f.lookups / Math.max(1, f.usual ?? 1), 1) })
  if (f.signal === 'same') return t(`reading.signals.same.${f.kind ?? 'msisdn'}`, { people: formatFull(f.people.length), n })
  return t(`reading.signals.${f.signal}`, { n }, f.lookups)
}
const names = (people: ReadingPerson[]) => formatConjunction(people.map((p) => p.name))

const found = computed<DataColumn[]>(() => [
  { key: 'what', label: t('reading.found'), rowHeader: true },
  { key: 'who', label: t('screens.audit.who') },
  { key: 'day', label: t('reading.day'), nowrap: true },
  { key: 'explained', label: t('reading.explanation') },
  { key: 'entries', label: t('screens.explorer.actions') },
])
const columns = computed<DataColumn[]>(() => [
  { key: 'person', label: t('reading.person'), rowHeader: true },
  { key: 'lookups', label: t('reading.lookups'), numeric: true },
  { key: 'usual', label: t('reading.usual'), numeric: true },
  { key: 'most', label: t('reading.most'), numeric: true },
  { key: 'odd', label: t('reading.odd'), numeric: true },
  { key: 'files', label: t('reading.files'), numeric: true },
  { key: 'trend', label: t('reading.trend') },
  { key: 'entries', label: t('screens.explorer.actions') },
])
/** The audit log, already narrowed to one person. A person is never part of an address, so it is handed over. */
function entries(person: ReadingPerson, day?: string) {
  handOver('audit-person', String(person.id))
  void router.push({ path: '/monitoring/audit', query: { category: 'data', ...(day ? { from: day, to: day } : {}) } })
}
const roles = (reader: Reader) => formatConjunction(reader.roles.map(roleName))
</script>

<template>
  <div class="flex flex-col gap-5">
    <MonitoringHeader :help="t('reading.help')" />
    <FilterBar layout="view">
      <Field v-slot="{ control }" :label="t('analysis.window')">
        <Select v-bind="control" v-model="days" :options="periods" />
      </Field>
    </FilterBar>

    <Card :title="t('reading.title')" :subtitle="t('reading.text')" flush>
      <DataTable
        :columns="found" :rows="data?.findings ?? []" :row-key="(f) => f.id" :label="t('reading.title')" :muted="(f) => f.explained !== null" two-lines
        :loading="reading.isPending.value" :failed="reading.isError.value" :error="reading.error.value" :empty-message="t('reading.nothing')"
        @retry="reading.refetch()"
      >
        <template #cell="{ row: f, column }">
          <template v-if="column.key === 'what'">{{ say(f) }}</template>
          <bdi v-else-if="column.key === 'who'">{{ names(f.people) }}</bdi>
          <DateText v-else-if="column.key === 'day'" :value="f.day" />
          <template v-else-if="column.key === 'explained'">
            <div v-if="f.explained" class="py-1.5">
              <bdi>{{ f.explained.text }}</bdi>
              <p class="text-xs"><bdi>{{ f.explained.by }}</bdi>{{ ' · ' }}<DateText :value="f.explained.at" /></p>
            </div>
            <Button v-else size="sm" @click="explaining = f">{{ t('reading.explainOpen') }}</Button>
          </template>
          <Button v-else-if="f.people.length === 1" size="sm" variant="link" class="-ms-2" @click="entries(f.people[0]!, f.day)">{{ t('reading.entries') }}</Button>
          <span v-else class="text-[var(--c-text-muted)]">—</span>
        </template>
      </DataTable>
    </Card>

    <WhoLookedCard :since="data?.since" />

    <Card :title="t('reading.readers')" flush>
      <DataTable
        :columns="columns" :rows="data?.readers ?? []" :row-key="(r) => r.person.id" :label="t('reading.readers')" two-lines
        :loading="reading.isPending.value" :failed="reading.isError.value" :error="reading.error.value" :empty-message="t('reading.noReaders')"
        @retry="reading.refetch()"
      >
        <template #cell="{ row: r, column }">
          <template v-if="column.key === 'person'">
            <bdi>{{ r.person.name }}</bdi>
            <p class="text-xs font-normal text-[var(--c-text-secondary)]"><bdi>{{ roles(r) }}</bdi></p>
          </template>
          <template v-else-if="column.key === 'lookups'">{{ formatFull(r.lookups) }}</template>
          <template v-else-if="column.key === 'usual'">{{ formatFull(r.usual) }}</template>
          <template v-else-if="column.key === 'most'">{{ formatFull(r.most) }}</template>
          <template v-else-if="column.key === 'odd'">{{ formatPercent(r.oddHours, 0) }}</template>
          <template v-else-if="column.key === 'files'">{{ formatFull(r.files) }}</template>
          <Sparkline v-else-if="column.key === 'trend'" :values="r.trend" :label="t('reading.trendOf', { name: r.person.name })" />
          <Button v-else size="sm" variant="link" class="-ms-2" @click="entries(r.person)">{{ t('reading.entries') }}</Button>
        </template>
      </DataTable>
    </Card>

    <ExplainFindingDialog :finding="explaining" :words="explaining ? say(explaining) : ''" @close="explaining = null" />
  </div>
</template>
