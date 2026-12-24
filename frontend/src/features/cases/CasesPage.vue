<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useCases, useStopWatching, useWatches, type CaseKind, type CaseListRequest, type CaseStatus } from '@/api/cases'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import Pagination from '@/design-system/Pagination.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import { formatFull } from '@/lib/format'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import CaseStatusBadge from './CaseStatus.vue'
import { caseNumber, caseTitle } from './words'

/**
 * Every case, and what this person watches.
 *
 * The filters are in the address; what is searched for is not, because it can be a number or a handset (private filters).
 */
const { t } = useI18n()
const route = useRoute()
const tab = computed(() => (route.query['tab'] === 'watched' ? 'watched' : 'cases'))

const show = ref<CaseListRequest['show']>('open')
const kind = ref<CaseKind | ''>('')
const status = ref<CaseStatus | ''>('')
const search = ref('')
const { draft, apply } = useFilterText(search)
const page = ref(1)
useFilterAddress(
  {
    show: param(show, ['open', 'mine', 'unassigned', 'all']),
    kind: param(kind, ['investigation', 'defect']),
    status: param(status, ['open', 'working', 'sent', 'waiting', 'closed']),
  },
  { page, privateFilters: [search], keep: ['tab'], scope: 'tab' },
)
const request = computed<CaseListRequest>(() => ({
  show: show.value, kind: kind.value || null, status: status.value || null, search: search.value || null, page: page.value, pageSize: 25,
}))
const list = useCases(request, () => tab.value === 'cases')
const data = computed(() => list.data.value)
const watches = useWatches()
const stop = useStopWatching()
const everyone = ref(false)
const watched = computed(() => (watches.data.value?.watches ?? []).filter((w) => everyone.value || w.mine))

const tabs = computed(() => [
  { id: 'cases', label: t('cases.tabs.cases'), to: { query: {} } },
  { id: 'watched', label: t('cases.tabs.watched'), count: watches.data.value?.watches.filter((w) => w.mine).length, to: { query: { tab: 'watched' } } },
])
const count = (key: 'open' | 'mine' | 'unassigned') => (data.value ? ` (${formatFull(data.value.counts[key])})` : '')
const chips = computed(() => [
  kind.value && { text: t(`cases.kinds.${kind.value}`), remove: () => { kind.value = '' } },
  status.value && { text: t(`cases.status.${status.value}`), remove: () => { status.value = '' } },
  search.value && { text: search.value, remove: () => { search.value = '' } },
])
const columns = computed<DataColumn[]>(() => [
  { key: 'case', label: t('cases.column.case'), rowHeader: true },
  { key: 'about', label: t('cases.column.about') },
  { key: 'status', label: t('cases.column.status') },
  { key: 'who', label: t('cases.column.who') },
  { key: 'opened', label: t('cases.column.opened') },
  { key: 'changed', label: t('cases.column.changed') },
])
const watchColumns = computed<DataColumn[]>(() => [
  { key: 'what', label: t('watch.column.what'), rowHeader: true },
  { key: 'why', label: t('watch.column.why') },
  { key: 'change', label: t('watch.column.change') },
  { key: 'until', label: t('watch.column.until'), nowrap: true },
  { key: 'actions', label: '', numeric: true },
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('nav.cases')" :help="t('cases.help')" article="cases" :tabs="tabs" :tab="tab" />

    <template v-if="tab === 'cases'">
      <FilterBar :chips="chips">
        <Field v-slot="{ control }" :label="t('cases.search')" :hint="t('cases.searchHint')" class="lg:col-span-2">
          <Search v-bind="control" v-model="draft" @keydown.enter="apply" @clear="apply" />
        </Field>
        <Field v-slot="{ control }" :label="t('cases.show')">
          <Select v-bind="control" v-model="show">
            <option value="open">{{ t('cases.shows.open') }}{{ count('open') }}</option>
            <option value="mine">{{ t('cases.shows.mine') }}{{ count('mine') }}</option>
            <option value="unassigned">{{ t('cases.shows.unassigned') }}{{ count('unassigned') }}</option>
            <option value="all">{{ t('cases.shows.all') }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('cases.kind')">
          <Select v-bind="control" v-model="kind">
            <option value="">{{ t('dashboard.form.all') }}</option>
            <option v-for="k in ['investigation', 'defect'] as const" :key="k" :value="k">{{ t(`cases.kinds.${k}`) }}</option>
          </Select>
        </Field>
        <Field v-slot="{ control }" :label="t('cases.column.status')">
          <Select v-bind="control" v-model="status">
            <option value="">{{ t('dashboard.form.all') }}</option>
            <option v-for="s in ['open', 'working', 'waiting', 'sent', 'closed'] as const" :key="s" :value="s">{{ t(`cases.status.${s}`) }}</option>
          </Select>
        </Field>
      </FilterBar>
      <FilterResults :count="data?.total" :pending="list.isFetching.value" :failed="list.isError.value">{{ data ? t('cases.count', { n: formatFull(data.total) }, data.total) : '' }}</FilterResults>

      <Card flush>
        <div class="relative overflow-x-auto">
          <DataTable
            :columns="columns" :label="t('nav.cases')" :rows="data?.rows ?? []" :row-key="(r) => r.id" compact two-lines
            :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" :empty-message="t('cases.none')" @retry="list.refetch()"
          >
            <template #empty-action><p class="max-w-md text-xs">{{ t('cases.noneHint') }}</p></template>
            <template #cell="{ row: r, column }">
              <template v-if="column.key === 'case'">
                <RouterLink :to="`/cases/${r.id}`" class="text-[var(--c-accent)] hover:underline"><bdi>{{ caseTitle(r) }}</bdi></RouterLink>
                <p class="text-2xs font-normal text-[var(--c-text-muted)]"><bdi dir="ltr">{{ caseNumber(r.id) }}</bdi> · {{ t(`cases.kinds.${r.kind}`) }}</p>
              </template>
              <template v-else-if="column.key === 'about'">
                <template v-if="r.subjects.length">
                  <span class="tabular"><IdentifierText :value="r.subjects[0]!.value" :kind="r.subjects[0]!.kind" /></span>
                  <p class="text-2xs text-[var(--c-text-muted)]">
                    {{ t(`dashboard.cards.risk.list.kind.${r.subjects[0]!.kind}`) }}<template v-if="r.subjects.length > 1">{{ ' ' }}{{ t('cases.more', { n: formatFull(r.subjects.length - 1) }) }}</template>
                  </p>
                </template>
                <template v-else-if="r.period">
                  <DateText v-if="r.period.to" :value="r.period.from" :to="r.period.to" />
                  <I18nT v-else keypath="cases.since" scope="global"><template #day><DateText :value="r.period.from" /></template></I18nT>
                </template>
              </template>
              <CaseStatusBadge v-else-if="column.key === 'status'" :status="r.status" :outcome="r.outcome" />
              <template v-else-if="column.key === 'who'">
                <bdi v-if="r.assignee">{{ r.assignee.name }}</bdi>
                <span v-else class="text-[var(--c-text-muted)]">{{ t('cases.nobody') }}</span>
              </template>
              <template v-else-if="column.key === 'opened'">
                <DateText :value="r.openedAt" as="relative" />
                <p class="text-2xs text-[var(--c-text-muted)]"><bdi>{{ t('cases.openedBy', { person: r.openedBy }) }}</bdi></p>
              </template>
              <DateText v-else :value="r.changedAt" as="relative" />
            </template>
          </DataTable>
        </div>
        <Pagination v-if="data && data.total > data.pageSize" :page="data.page" :page-size="data.pageSize" :total="data.total" :loading="list.isFetching.value" @update:page="page = $event" />
      </Card>
    </template>

    <template v-else>
      <Checkbox v-model="everyone" :label="t('watch.everyone')" class="w-fit" />
      <Card flush>
        <div class="relative overflow-x-auto">
          <DataTable
            :columns="watchColumns" :label="t('cases.tabs.watched')" :rows="watched" :row-key="(r) => r.id" compact two-lines
            :loading="watches.isPending.value" :failed="watches.isError.value" :error="watches.error.value" :empty-message="t('watch.none')" @retry="watches.refetch()"
          >
            <template #empty-action><p class="max-w-md text-xs">{{ t('watch.noneHint') }}</p></template>
            <template #cell="{ row: w, column }">
              <template v-if="column.key === 'what'">
                <span class="tabular"><IdentifierText :value="w.subject.value" :kind="w.subject.kind" /></span>
                <p class="text-2xs font-normal text-[var(--c-text-muted)]">{{ t(`dashboard.cards.risk.list.kind.${w.subject.kind}`) }}</p>
              </template>
              <template v-else-if="column.key === 'why'">
                <p class="max-w-96 text-pretty"><bdi>{{ w.reason }}</bdi></p>
                <p v-if="!w.mine" class="text-2xs text-[var(--c-text-muted)]"><bdi>{{ w.by }}</bdi></p>
              </template>
              <template v-else-if="column.key === 'change'">
                <template v-if="w.lastChange">
                  <p class="font-medium">{{ t(`watch.change.${w.lastChange.what}`) }}</p>
                  <p class="text-2xs text-[var(--c-text-muted)]"><DateText :value="w.lastChange.day" /></p>
                </template>
                <span v-else class="text-[var(--c-text-muted)]">
                  <I18nT keypath="watch.noChange" scope="global"><template #day><DateText :value="w.since" /></template></I18nT>
                </span>
              </template>
              <DateText v-else-if="column.key === 'until'" :value="w.until" />
              <Button v-else-if="w.mine" size="sm" variant="ghost" @click="stop.mutate(w.id)">{{ t('watch.stop') }}</Button>
            </template>
          </DataTable>
        </div>
      </Card>
    </template>
  </div>
</template>
