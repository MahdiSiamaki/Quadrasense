<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Notice from '@/design-system/Notice.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import { computed, ref, watch } from 'vue'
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
const empty = () => ({ term: '', level: '', kind: '', method: '', status: '', slow: false, order: 'newest', source: '' })
const period = ref(recent(1440))
const { selection, presets } = useArchivePeriod(period, true)
const f = ref(empty())
const size = ref(25)
const page = ref(1)
const pinned = ref<ArchiveRange>()
const resetDetails = ref(0)
const term = ref('')
watch(() => f.value.term, (text, _, onCleanup) => {
  const timer = setTimeout(() => { term.value = text.trim() }, 300)
  onCleanup(() => clearTimeout(timer))
})
const fields = computed(() => ({
  term: term.value || undefined, level: f.value.level || undefined, kind: f.value.kind || undefined,
  method: f.value.method || undefined, status: f.value.status ? Number(f.value.status) : undefined,
  source: f.value.source || undefined, slow: f.value.slow, order: f.value.order,
  page: page.value, pageSize: size.value,
}))
const { data, isFetching, isError, error, isPending, refetch, dataUpdatedAt } =
  useArchive<EventResult>('events/search', period, fields, interval, pinned)
const results = computed(() => data.value?.result)
const columns = computed(() => ['time', 'level', 'source', 'status', 'elapsed'].map(key => ({
  key, label: t(`logs.${key}`), numeric: key === 'elapsed', nowrap: key === 'time',
})))
const summary = computed(() => {
  const counts = results.value?.summary
  return [
    [t('logs.total'), formatFull(counts?.total ?? 0)],
    [t('logs.errors'), formatFull(counts?.errors ?? 0)],
    [t('logs.slowCount'), formatFull(counts?.slowCount ?? 0)],
    [t('analysis.p95'), formatDuration(counts?.p95 ?? null)],
  ]
})
function resetPage() {
  page.value = 1
  pinned.value = undefined
  resetDetails.value++
}
watch([period, size, f, term], resetPage, { deep: true })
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
  f.value = empty()
  term.value = ''
  period.value = recent(1440)
}
</script>

<template>
  <RefreshControls logs v-model="interval" :busy="isFetching" :manual-only="!refreshes(period) || page > 1"
      :at="dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined" @refresh="refresh" />
  <p class="text-xs text-[var(--c-text-secondary)]">{{ t('archive.scope') }}</p>
  <Card>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <Field v-slot="{ control }" :label="t('analysis.window')" class="w-max min-w-80 max-w-full">
        <PeriodField v-bind="control" v-model="selection" :presets="presets" times />
      </Field>
      <Checkbox v-model="period.currentOnly" :label="t('archive.current')" />
    </div>
    <div class="mt-4 grid grid-cols-4 border-t pt-4 gap-3 text-xs text-[var(--c-text-secondary)]">
      <Field v-slot="{ control }" :label="t('screens.audit.search')" class="col-span-2">
        <Search v-bind="control" v-model="f.term" maxlength="256" :placeholder="t('logs.query')" />
      </Field>
      <Field v-slot="{ control }" :label="t('logs.kind')">
        <Select v-bind="control" v-model="f.kind">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['http','service']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
        </Select>
      </Field>
      <Field v-slot="{ control }" :label="t('logs.level')">
        <Select v-bind="control" v-model="f.level">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['info','warning','error','critical']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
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
      <div class="col-span-2 flex flex-wrap items-end gap-3">
        <Checkbox v-model="f.slow" :label="t('logs.slow')" />
        <Select v-model="f.order" :aria-label="t('logs.sort')">
          <option value="newest">{{ t('logs.newest') }}</option>
          <option value="slowest">{{ t('logs.slowest') }}</option>
        </Select>
        <Select v-model="size" :aria-label="t('archive.size')">
          <option v-for="n in [25,50,100,200]" :key="n" :value="n">{{ formatFull(n) }}</option>
        </Select>
      </div>
      <div class="col-span-full flex flex-wrap items-center gap-3">
        <RecordingState v-if="data" :recording="data.recording" :range="period.minutes === -1 ? undefined : data.request.range" />
        <Button size="sm" variant="ghost" class="ms-auto" @click="clear">{{ t('logs.clear') }}</Button>
        <LogDownload :count="results?.summary.total ?? 0" :query="data?.request" :disabled="isFetching || isError || term !== f.term.trim()" />
      </div>
      <div v-if="f.source || results?.sources.length" class="col-span-full flex flex-wrap items-center gap-2">
        <span>{{ t('archive.sources') }}</span>
        <Button v-if="f.source" variant="link" size="sm" class="max-w-full whitespace-normal [overflow-wrap:anywhere]" @click="f.source = ''">
          {{ t('archive.clearSource') }} · <bdi dir="ltr">{{ f.source }}</bdi> ×
        </Button>
        <template v-else>
          <Button v-for="item in results?.sources" :key="item.source" size="sm"
            class="max-w-full"
            @click="f.source = item.source">
            <bdi dir="ltr" class="min-w-0 truncate-name font-mono" :title="item.source">{{ item.source }}</bdi>
            <strong>{{ formatFull(item.count) }}</strong>
            <span v-if="item.errors" class="text-[var(--c-danger-text)]">{{ t('logs.error') }} {{ formatFull(item.errors) }}</span>
          </Button>
        </template>
      </div>
    </div>
  </Card>
  <Notice v-if="data && isError" tone="danger">{{ t('monitor.stale') }}</Notice>
  <Card flush>
    <DataTable
      :label="t('monitor.events')" :rows="results?.items ?? []" :row-key="e => e.id"
      :detail-label="e => t('logs.detail') + ' · ' + e.id" :reset-key="resetDetails"
      :columns="columns" :loading="isPending" :failed="isError && !data" :error="error"
      :empty-message="t('archive.noEvents')" @retry="refetch()"
    >
      <template #heading>
        <dl v-if="data" class="grid grid-cols-4 divide-x border-b py-3">
          <div v-for="([label, value], index) in summary" :key="label" class="flex items-center justify-between gap-2 px-4">
            <dt class="text-xs text-[var(--c-text-secondary)]">
              {{ label }}
              <HelpTip v-if="index === 3" article="logs" :label="t('analysis.p95')" :text="t('helpPanel.p95')" />
            </dt>
            <dd class="tabular font-semibold">{{ value }}</dd>
          </div>
        </dl>
      </template>
      <template #cell="{ row: e, column }">
        <DateText v-if="column.key === 'time'" :value="e.at" as="datetime" />
        <StatusBadge v-else-if="column.key === 'level'" :tone="e.level === 'info' ? 'neutral' : e.level === 'warning' ? 'warning' : 'danger'">
          {{ t(`logs.${e.level}`) }}
        </StatusBadge>
        <bdi v-else-if="column.key === 'source'" dir="ltr" class="font-mono text-xs">{{ e.method }} {{ e.source }}</bdi>
        <IdentifierText v-else-if="column.key === 'status'" :value="String(e.status ?? '—')" />
        <bdi v-else>{{ formatDuration(e.elapsedMs) }}</bdi>
      </template>
      <template #detail="{ row: e }">
        <div class="flex flex-wrap items-center gap-4">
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
        <Pagination :page="page" :page-size="size" :total="results?.summary.total ?? 0" :loading="isFetching" @update:page="changePage" />
      </template>
    </DataTable>
  </Card>
</template>
