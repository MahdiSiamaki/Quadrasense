<script setup lang="ts">
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Icon from '@/design-system/Icon.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import DataTable from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Notice from '@/design-system/Notice.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import { computed, ref, toRefs, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Permission, useAuth } from '@/features/auth/useAuth'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull, formatDuration } from '@/lib/format'
import { recent, refreshes, useArchive, type ArchiveRange, type EventResult } from './archive'
import PeriodField from '@/design-system/PeriodField.vue'
import { useArchivePeriod } from './useArchivePeriod'
import RecordingState from './RecordingState.vue'
import RefreshControls from './RefreshControls.vue'
import LogDownload from './LogDownload.vue'

const { t } = useI18n()
const { can } = useAuth()
const interval = ref('0')
const empty = () => ({ level: '', kind: '', method: '', status: '', slow: false, order: 'newest', source: '' })
const period = ref(recent(1440))
const { selection, presets, parameters } = useArchivePeriod(period, true)
const f = ref(empty())
const size = ref(25)
const page = ref(1)
const pinned = ref<ArchiveRange>()
const resetDetails = ref(0)
const term = ref('')
const filters = toRefs(f.value)
useFilterAddress({
  ...parameters,
  term: param(term, value => value.length <= 256),
  level: param(filters.level, ['info', 'warning', 'error', 'critical']),
  kind: param(filters.kind, ['http', 'service']),
  method: param(filters.method, v => /^[A-Z]+$/.test(v)),
  status: param(filters.status, v => /^[1-5]\d\d$/.test(v)),
  source: param(filters.source),
  slow: param(filters.slow),
  order: param(filters.order, ['newest', 'slowest']),
  pageSize: param(size, [25, 50, 100, 200]),
}, { page })
const { draft } = useFilterText(term)

function routeName(source: string) {
  return source.replace(/\{([^{}:]+):[^{}]+\}/g, '{$1}')
}
const chips = computed(() => {
  const v = f.value
  const labelled = (name: string, value: string) => t('filterBar.chip', { name, value })
  return [
    term.value && { text: labelled(t('screens.audit.search'), term.value), remove: () => { term.value = '' } },
    v.level && { text: labelled(t('logs.level'), t(`logs.${v.level}`)), remove: () => { v.level = '' } },
    v.source && { text: routeName(v.source), remove: () => { v.source = '' } },
    v.kind && { text: labelled(t('logs.kind'), t(`logs.${v.kind}`)), more: true, remove: () => { v.kind = '' } },
    v.method && { text: labelled(t('logs.method'), v.method), more: true, remove: () => { v.method = '' } },
    v.status && { text: labelled(t('logs.status'), v.status), more: true, remove: () => { v.status = '' } },
    v.slow && { text: t('filterBar.slow'), more: true, remove: () => { v.slow = false } },
    period.value.currentOnly && { text: t('archive.current'), more: true, remove: () => { period.value.currentOnly = false } },
  ]
})
const fields = computed(() => ({
  term: term.value || undefined, level: f.value.level || undefined, kind: f.value.kind || undefined,
  method: f.value.method || undefined, status: f.value.status ? Number(f.value.status) : undefined,
  source: f.value.source || undefined, slow: f.value.slow, order: f.value.order,
  page: page.value, pageSize: size.value,
}))
const { data, isPlaceholderData, isFetching, isError, error, isPending, refetch, dataUpdatedAt } =
  useArchive<EventResult>('events/search', period, fields, interval, pinned)
const results = computed(() => data.value?.result)
const columns = computed(() => ['time', 'level', 'source', 'status', 'elapsed'].map(key => ({
  key, label: key === 'source' ? t('filterBar.route') : t(`logs.${key}`), numeric: key === 'elapsed' || key === 'status', nowrap: key === 'time',
})))
const summary = computed(() => {
  const counts = results.value?.summary
  return [
    [t('filterBar.errors'), formatFull(counts?.errors ?? 0)],
    [t('filterBar.slowCount'), formatFull(counts?.slowCount ?? 0)],
    [t('analysis.p95'), formatDuration(counts?.p95 ?? null)],
  ]
})
function resetPage() {
  page.value = 1
  pinned.value = undefined
  resetDetails.value++
}
watch([period, size, f, term], () => { pinned.value = undefined; resetDetails.value++ }, { deep: true })
watch(interval, value => { if (value !== '0') resetPage() })
function changePage(next: number) {
  // Keep the first page reproducible even when navigating back as new events arrive.
  pinned.value = data.value?.request.range
  interval.value = '0'
  page.value = next
  resetDetails.value++
}
function refresh() {
  if (pinned.value) resetPage()
  else void refetch()
}
function clear() {
  for (const chip of chips.value) if (chip) chip.remove()
  draft.value = ''
}
</script>

<template>
  <RefreshControls logs v-model="interval" :busy="isFetching" :manual-only="!refreshes(period) || page > 1"
      :at="dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined" @refresh="refresh" />
  <FilterBar layout="logs" :chips="chips">
    <Field v-slot="{ control }" :label="t('screens.audit.search')">
      <Search v-bind="control" v-model="draft" maxlength="256" :placeholder="t('filterBar.routeExample')" />
    </Field>
    <Field v-slot="{ control }" :label="t('analysis.window')">
      <PeriodField v-bind="control" v-model="selection" :presets="presets" times />
    </Field>
    <Field v-slot="{ control }" :label="t('logs.level')">
      <Select v-bind="control" v-model="f.level">
        <option value="">{{ t('logs.any') }}</option>
        <option v-for="k in ['info','warning','error','critical']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
      </Select>
    </Field>
    <Field v-slot="{ control }" :label="t('filterBar.route')">
      <Select v-bind="control" v-model="f.source">
        <option value="">{{ t('filterBar.allRoutes') }}</option>
        <option v-if="f.source && !results?.sources.some(x => x.source === f.source)" :value="f.source" dir="ltr">{{ routeName(f.source) }}</option>
        <option v-for="item in results?.sources" :key="item.source" :value="item.source" dir="ltr">
          {{ routeName(item.source) }} ({{ formatFull(item.count) }})
        </option>
      </Select>
    </Field>
    <template #more>
      <Field v-slot="{ control }" :label="t('logs.kind')">
        <Select v-bind="control" v-model="f.kind">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['http','service']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
        </Select>
      </Field>
      <Field v-slot="{ control }" :label="t('logs.method')">
        <Select v-bind="control" v-model="f.method">
          <option value="">{{ t('logs.any') }}</option>
          <option v-if="f.method && !results?.methods.includes(f.method)" :value="f.method">{{ f.method }}</option>
          <option v-for="k in results?.methods ?? []" :key="k" :value="k">{{ k }}</option>
        </Select>
      </Field>
      <Field v-slot="{ control }" :label="t('logs.status')">
        <Select v-bind="control" v-model="f.status">
          <option value="">{{ t('logs.any') }}</option>
          <option v-if="f.status && !results?.codes.includes(Number(f.status))" :value="f.status">{{ f.status }}</option>
          <option v-for="k in results?.codes ?? []" :key="k" :value="String(k)">{{ k }}</option>
        </Select>
      </Field>
      <Checkbox v-model="f.slow" :label="t('filterBar.slow')" />
      <Checkbox v-model="period.currentOnly" :label="t('archive.current')" />
    </template>
  </FilterBar>
  <Notice v-if="data && isError" tone="danger">{{ t('monitor.stale') }}</Notice>
  <Notice v-if="data?.recording.retrying" tone="warning">{{ t('archive.retrying') }}</Notice>
  <Notice v-if="data?.recording.dropped" tone="danger">{{ t('archive.dropped', { n: formatFull(data.recording.dropped) }) }}</Notice>
  <FilterResults :count="results?.summary.total" :pending="isPlaceholderData" :failed="isError" :revision="dataUpdatedAt" />
  <Card flush :aria-label="t('monitor.events')">
    <div class="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2 border-b px-4 py-2 text-sm">
      <template v-if="results?.items.length">
        <p class="tabular font-semibold">{{ t('filterBar.events', { n: formatFull(results.summary.total) }) }}</p>
        <p class="tabular flex flex-wrap items-center gap-x-5 text-[var(--c-text-secondary)]">
          <span v-for="([label, value], index) in summary" :key="label" class="inline-flex items-center gap-1">
            {{ label }}
            <b class="font-medium" :class="index === 0 && results.summary.errors ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text)]'">{{ value }}</b>
            <HelpTip v-if="index === 2" article="logs" :label="t('analysis.p95')" :text="t('helpPanel.p95')" />
          </span>
        </p>
      </template>
      <span v-else-if="isPending" class="text-[var(--c-text-muted)]">{{ t('states.loading') }}</span>
      <div class="ms-auto flex items-center gap-2">
        <Select v-model="f.order" class="w-36" :aria-label="t('logs.sort')">
          <option value="newest">{{ t('logs.newest') }}</option>
          <option value="slowest">{{ t('logs.slowest') }}</option>
        </Select>
        <LogDownload :count="results?.summary.total ?? 0" :query="data?.request"
          :disabled="isFetching || isPlaceholderData || isError || term !== draft.trim()" />
      </div>
    </div>
    <div v-if="isError && !data" class="p-4">
      <Notice tone="danger">
        {{ t('filterBar.unavailable') }}
        <template #action><Button size="sm" @click="refetch()">{{ t('states.tryAgain') }}</Button></template>
      </Notice>
    </div>
    <div v-else-if="results && !results.items.length" class="flex flex-col items-center gap-3 py-16 text-center">
      <Icon name="search" :size="22" class="text-[var(--c-text-muted)]" />
      <p class="font-medium">{{ t('filterBar.noEvents') }}</p>
      <Button size="sm" @click="clear">{{ t('logs.clear') }}</Button>
    </div>
    <DataTable v-else :loading-rows="10" :class="{ 'opacity-60': isPlaceholderData }"
      :label="t('monitor.events')" :rows="results?.items ?? []" :row-key="e => e.id"
      :detail-label="e => t('logs.detail') + ' · ' + e.id" :reset-key="resetDetails"
      :columns="columns" :loading="isPending" :failed="isError && !data" :error="error"
      :empty-message="t('archive.noEvents')" @retry="refetch()"
    >
      <template #cell="{ row: e, column }">
        <DateText v-if="column.key === 'time'" :value="e.at" as="datetime" />
        <StatusBadge v-else-if="column.key === 'level'" :tone="e.level === 'info' ? 'neutral' : e.level === 'warning' ? 'warning' : 'danger'">
          {{ t(`logs.${e.level}`) }}
        </StatusBadge>
        <bdi v-else-if="column.key === 'source'" dir="ltr" class="font-mono text-xs"><span class="text-[var(--c-text-muted)]">{{ e.method }}</span> {{ routeName(e.source) }}</bdi>
        <IdentifierText v-else-if="column.key === 'status'" :value="String(e.status ?? '—')" />
        <bdi v-else>{{ formatDuration(e.elapsedMs) }}</bdi>
      </template>
      <template #detail="{ row: e }">
        <div class="flex flex-wrap items-center gap-4">
          <span>{{ t('filterBar.registered') }} <bdi dir="ltr" class="font-mono">{{ e.source }}</bdi></span>
          <DateText :value="e.at" as="time" />
          <span>{{ t(`logs.${e.kind}`) }}</span>
          <span>{{ t('archive.eventId') }} <IdentifierText :value="String(e.id)" /></span>
          <span v-if="e.status === 499">{{ t('logs.cancelled') }}</span>
          <span v-if="e.requestId">{{ t('logs.trace') }} <IdentifierText :value="String(e.requestId)" /></span>
          <span v-if="e.correlationId">{{ t('logs.correlation') }} <IdentifierText :value="String(e.correlationId)" /></span>
          <span v-if="e.eventCode != null">{{ t('logs.code') }} <IdentifierText :value="String(e.eventCode)" /></span>
          <span v-if="e.exceptionType">{{ t('logs.exception') }} <bdi dir="ltr">{{ e.exceptionType }}</bdi></span>
          <RouterLink v-if="can(Permission.AuditView) && e.requestId" :to="{ name: 'audit', query: { request: e.requestId } }"
            class="text-[var(--c-accent)] hover:underline">{{ t('logs.correlate') }}</RouterLink>
        </div>
      </template>
      <template #foot>
        <div class="flex flex-wrap items-center border-t">
          <Pagination class="flex-1 border-t-0!" :page="page" :page-size="size" :total="results?.summary.total ?? 0" :loading="isFetching" @update:page="changePage" />
          <Select v-model="size" class="me-4 w-28" :aria-label="t('archive.size')">
            <option v-for="n in [25,50,100,200]" :key="n" :value="n">{{ formatFull(n) }}</option>
          </Select>
        </div>
      </template>
    </DataTable>
    <RecordingState v-if="data" quiet class="border-t px-4 py-2" :recording="data.recording" :range="period.minutes === -1 ? undefined : data.request.range" />
  </Card>
</template>
