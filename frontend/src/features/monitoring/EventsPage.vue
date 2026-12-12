<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Permission, useAuth } from '@/features/auth/useAuth'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull, formatDuration } from '@/lib/format'
import { recent, refreshes, useArchive, type ArchiveRange, type EventResult } from './archive'
import PeriodPicker from './PeriodPicker.vue'
import RecordingState from './RecordingState.vue'
import RefreshControls from './RefreshControls.vue'
import LogDownload from './LogDownload.vue'
import { field } from './logFilters'

const { t } = useI18n()
const { can } = useAuth()
const interval = ref('0')
const empty = () => ({ term: '', level: '', kind: '', method: '', status: '', slow: false, order: 'newest', source: '' })
const period = ref(recent(1440))
const f = ref(empty())
const size = ref(25)
const page = ref(1)
const pinned = ref<ArchiveRange>()
const expanded = ref('')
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
  expanded.value = ''
}
watch([period, size, f, term], resetPage, { deep: true })
watch(interval, value => { if (value !== '0') resetPage() })
function changePage(next: number) {
  // Keep the first page reproducible even when navigating back as new events arrive.
  pinned.value = data.value?.request.range
  interval.value = '0'
  page.value = next
  expanded.value = ''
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
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="text-lg font-semibold">{{ t('monitor.events') }}</h2>
    <RefreshControls v-model="interval" :busy="isFetching" :manual-only="!refreshes(period) || page > 1"
      :at="dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined" @refresh="refresh" />
  </div>
  <p class="text-xs text-[var(--c-text-secondary)]">{{ t('archive.scope') }}</p>
  <Card>
    <PeriodPicker v-model="period" all />
    <div class="mt-4 grid grid-cols-4 border-t pt-4 gap-3 text-xs text-[var(--c-text-secondary)]">
      <label class="col-span-2">{{ t('screens.audit.search') }}
        <input v-model="f.term" type="search" maxlength="256" :placeholder="t('logs.query')" :class="field" />
      </label>
      <label>{{ t('logs.kind') }}
        <select v-model="f.kind" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['http','service']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
        </select>
      </label>
      <label>{{ t('logs.level') }}
        <select v-model="f.level" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['info','warning','error','critical']" :key="k" :value="k">{{ t(`logs.${k}`) }}</option>
        </select>
      </label>
      <label>{{ t('logs.method') }}
        <select v-model="f.method" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-if="f.method && !results?.methods.includes(f.method)" :value="f.method">{{ f.method }}</option>
          <option v-for="k in results?.methods ?? []" :key="k" :value="k">{{ k }}</option>
        </select>
      </label>
      <label>{{ t('logs.status') }}
        <select v-model="f.status" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-if="f.status && !results?.codes.includes(Number(f.status))" :value="f.status">{{ f.status }}</option>
          <option v-for="k in results?.codes ?? []" :key="k" :value="String(k)">{{ k }}</option>
        </select>
      </label>
      <div class="col-span-2 flex flex-wrap items-end gap-3">
        <label class="flex items-center gap-2"><input v-model="f.slow" type="checkbox" />{{ t('logs.slow') }}</label>
        <select v-model="f.order" :aria-label="t('logs.sort')" class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5">
          <option value="newest">{{ t('logs.newest') }}</option>
          <option value="slowest">{{ t('logs.slowest') }}</option>
        </select>
        <select v-model="size" :aria-label="t('archive.size')" class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5">
          <option v-for="n in [25,50,100,200]" :key="n" :value="n">{{ formatFull(n) }}</option>
        </select>
      </div>
      <div class="col-span-full flex flex-wrap items-center gap-3">
        <RecordingState v-if="data" :recording="data.recording" :range="period.minutes === -1 ? undefined : data.request.range" />
        <Button size="sm" variant="ghost" class="ms-auto" @click="clear">{{ t('logs.clear') }}</Button>
        <LogDownload :count="results?.summary.total ?? 0" :query="data?.request" :disabled="isFetching || isError || term !== f.term.trim()" />
      </div>
      <div v-if="f.source || results?.sources.length" class="col-span-full flex flex-wrap items-center gap-2">
        <span>{{ t('archive.sources') }}</span>
        <button v-if="f.source" type="button" class="text-[var(--c-accent)] hover:underline [overflow-wrap:anywhere]" @click="f.source = ''">
          {{ t('archive.clearSource') }} · <bdi dir="ltr">{{ f.source }}</bdi> ×
        </button>
        <template v-else>
          <button v-for="item in results?.sources" :key="item.source" type="button" :title="item.source"
            class="inline-flex max-w-full items-center gap-2 rounded-[var(--radius-md)] border px-2 py-1 hover:bg-[var(--c-surface-hover)]"
            @click="f.source = item.source">
            <bdi dir="ltr" class="min-w-0 font-mono [overflow-wrap:anywhere]">{{ item.source }}</bdi>
            <strong>{{ formatFull(item.count) }}</strong>
            <span v-if="item.errors" class="text-[var(--c-danger-text)]">{{ t('logs.error') }} {{ formatFull(item.errors) }}</span>
          </button>
        </template>
      </div>
    </div>
  </Card>
  <p v-if="data && isError" role="alert">{{ t('monitor.stale') }}</p>
  <Card flush>
    <dl v-if="data" class="grid grid-cols-4 divide-x border-b py-3">
      <div v-for="[label, value] in summary" :key="label" class="flex items-center justify-between gap-2 px-4">
        <dt class="text-xs text-[var(--c-text-secondary)]">{{ label }}</dt>
        <dd class="tabular font-semibold">{{ value }}</dd>
      </div>
    </dl>
    <AsyncBoundary :is-loading="isPending" :is-error="isError && !data" :error="error" :is-empty="!results?.items.length"
      :empty-message="t('archive.noEvents')" gap="none" @retry="refetch()">
      <table class="w-full text-start text-sm">
        <thead class="border-b text-xs text-[var(--c-text-secondary)]">
          <tr><th v-for="k in ['time','level','source','status','elapsed']" :key="k" scope="col" class="px-4 py-2 text-start font-medium">{{ t(`logs.${k}`) }}</th></tr>
        </thead>
        <tbody class="divide-y">
          <template v-for="e in results?.items" :key="e.id">
            <tr class="cursor-pointer hover:bg-[var(--c-surface-hover)]" @click="expanded = expanded === e.id ? '' : e.id">
              <td class="whitespace-nowrap px-4 py-2 tabular">
                <button type="button" class="hover:underline" :aria-expanded="expanded === e.id" :title="t('logs.detail')"><DateText :value="e.at" as="datetime" /></button>
              </td>
              <td class="px-4 py-2 text-xs" :class="e.level === 'info' ? 'text-[var(--c-text-secondary)]' : e.level === 'warning' ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-danger-text)]'">{{ t(`logs.${e.level}`) }}</td>
              <td class="px-4 py-2 font-mono text-xs [overflow-wrap:anywhere]"><bdi dir="ltr">{{ e.method }} {{ e.source }}</bdi></td>
              <td class="px-4 py-2"><bdi dir="ltr">{{ e.status ?? '—' }}</bdi></td>
              <td class="px-4 py-2 tabular">{{ formatDuration(e.elapsedMs) }}</td>
            </tr>
            <tr v-if="expanded === e.id">
              <td colspan="5" class="bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
                <div class="flex flex-wrap items-center gap-4">
                  <DateText :value="e.at" as="time" />
                  <span>{{ t(`logs.${e.kind}`) }}</span>
                  <span>{{ t('archive.eventId') }} <bdi dir="ltr">{{ e.id }}</bdi></span>
                  <span v-if="e.status === 499">{{ t('logs.cancelled') }}</span>
                  <span v-if="e.requestId">{{ t('logs.trace') }} <bdi dir="ltr">{{ e.requestId }}</bdi></span>
                  <span v-if="e.correlationId">{{ t('logs.correlation') }} <bdi dir="ltr">{{ e.correlationId }}</bdi></span>
                  <span v-if="e.eventCode != null">{{ t('logs.code') }} <bdi dir="ltr">{{ e.eventCode }}</bdi></span>
                  <span v-if="e.exceptionType">{{ t('logs.exception') }} <bdi dir="ltr">{{ e.exceptionType }}</bdi></span>
                  <RouterLink v-if="can(Permission.AuditView) && e.requestId" :to="{ name: 'audit', query: { request: e.requestId } }"
                    class="text-[var(--c-accent)] hover:underline">{{ t('logs.correlate') }}</RouterLink>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <Pagination :page="page" :page-size="size" :total="results?.summary.total ?? 0" :loading="isFetching" @update:page="changePage" />
    </AsyncBoundary>
  </Card>
</template>
