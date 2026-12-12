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
import { stats, useMonitor, type OperationalEvent } from './monitor'
import RefreshControls from './RefreshControls.vue'
import LogDates from './LogDates.vue'
import LogDownload from './LogDownload.vue'
import { dayRange, field } from './logFilters'

const { t } = useI18n()
const { can } = useAuth()
const interval = ref('0')
const { data, isFetching, isError, error, isPending, refetch, dataUpdatedAt } = useMonitor<OperationalEvent[]>('events', interval)
const empty = () => ({ term: '', level: '', kind: '', method: '', status: '', slow: false, start: '', end: '', order: 'newest' })
const f = ref(empty())
const page = ref(1)
const expanded = ref('')
const methods = computed(() => [...new Set(data.value?.flatMap(e => e.method ? [e.method] : []))].sort())
const codes = computed(() => [...new Set(data.value?.flatMap(e => e.status ? [e.status] : []))].sort())
const results = computed(() => {
  const { term, kind, level, method, status, slow, start, end, order } = f.value
  const { from, to } = dayRange(start, end)
  const query = term.trim().toLowerCase()
  const matches = (data.value ?? []).filter(e =>
    (!kind || e.kind === kind) && (!level || e.level === level) && (!method || method === e.method)
    && (!status || String(e.status) === status) && (!slow || (e.elapsedMs ?? 0) >= 1000)
    && (!from || Date.parse(e.at) >= Date.parse(from)) && (!to || Date.parse(e.at) < Date.parse(to))
    && (!query || [e.source, e.exceptionType, e.eventCode, e.correlationId, e.requestId, e.id].join(' ').toLowerCase().includes(query)))
  return order === 'slowest' ? matches.sort((a,b) => (b.elapsedMs ?? -1) - (a.elapsedMs ?? -1)) : matches
})
const summary = computed(() => {
  const rows = results.value
  const times = stats(rows.map(e => e.elapsedMs))
  return [
    [t('logs.total'), formatFull(rows.length)],
    [t('logs.errors'), formatFull(rows.filter(e => ['error','critical'].includes(e.level)).length)],
    [t('logs.slowCount'), formatFull(rows.filter(e => (e.elapsedMs ?? 0) >= 1000).length)],
    [t('analysis.p95'), formatDuration(times?.p95 ?? null)],
  ]
})
const size = 25
const visible = computed(() => results.value.slice((page.value - 1) * size, page.value * size))
watch(f, () => { page.value = 1; expanded.value = '' }, { deep: true })
watch(results, rows => { page.value = Math.min(page.value, Math.max(1, Math.ceil(rows.length / size))) })
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="text-lg font-semibold">{{ t('monitor.events') }}</h2>
    <RefreshControls v-model="interval" :busy="isFetching" :at="dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : undefined" @refresh="refetch()" />
  </div>
  <p class="text-xs text-[var(--c-text-secondary)]">{{ t('logs.retain') }}</p>
  <Card>
    <div class="grid grid-cols-4 gap-3 text-xs text-[var(--c-text-secondary)]">
      <label class="col-span-2">{{ t('screens.audit.search') }}
        <input v-model="f.term" type="search" :placeholder="t('logs.query')" :class="field" />
      </label>
      <label>{{ t('logs.kind') }}
        <select v-model="f.kind" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['http','service']" :key="k" :value="k">{{ t('logs.' + k) }}</option>
        </select>
      </label>
      <label>{{ t('logs.level') }}
        <select v-model="f.level" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in ['info','warning','error','critical']" :key="k" :value="k">{{ t('logs.' + k) }}</option>
        </select>
      </label>
      <LogDates v-model:start="f.start" v-model:end="f.end" class="col-span-2" />
      <label>{{ t('logs.method') }}
        <select v-model="f.method" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in methods" :key="k" :value="k">{{ k }}</option>
        </select>
      </label>
      <label>{{ t('logs.status') }}
        <select v-model="f.status" :class="field">
          <option value="">{{ t('logs.any') }}</option>
          <option v-for="k in codes" :key="k" :value="String(k)">{{ k }}</option>
        </select>
      </label>
      <div class="col-span-full flex flex-wrap items-center gap-4">
        <label class="flex items-center gap-2"><input v-model="f.slow" type="checkbox" />{{ t('logs.slow') }}</label>
        <select v-model="f.order" :aria-label="t('logs.sort')" class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5">
          <option value="newest">{{ t('logs.newest') }}</option>
          <option value="slowest">{{ t('logs.slowest') }}</option>
        </select>
        <Button size="sm" variant="ghost" class="ms-auto" @click="f = empty()">{{ t('logs.clear') }}</Button>
        <LogDownload :count="results.length" :ids="results.map(e => e.id)" :disabled="isFetching || isError" />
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
    <AsyncBoundary :is-loading="isPending" :is-error="isError && !data" :error="error" :is-empty="!results.length"
      :empty-message="t('screens.audit.nothingMatchesTheseFilters')" gap="none" @retry="refetch()">
      <table class="w-full text-start text-sm">
        <thead class="border-b text-xs text-[var(--c-text-secondary)]">
          <tr><th v-for="k in ['time','level','source','status','elapsed']" :key="k" scope="col" class="px-4 py-2 text-start font-medium">{{ t('logs.' + k) }}</th></tr>
        </thead>
        <tbody class="divide-y">
          <template v-for="e in visible" :key="e.id">
            <tr class="cursor-pointer hover:bg-[var(--c-surface-hover)]" @click="expanded = expanded === e.id ? '' : e.id">
              <td class="whitespace-nowrap px-4 py-2 tabular">
                <button type="button" class="hover:underline" :aria-expanded="expanded === e.id" :title="t('logs.detail')"><DateText :value="e.at" as="time" /></button>
              </td>
              <td class="px-4 py-2 text-xs" :class="e.level === 'info' ? 'text-[var(--c-text-secondary)]' : e.level === 'warning' ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-danger-text)]'">{{ t('logs.' + e.level) }}</td>
              <td class="px-4 py-2 font-mono text-xs [overflow-wrap:anywhere]"><bdi dir="ltr">{{ e.method }} {{ e.source }}</bdi></td>
              <td class="px-4 py-2"><bdi dir="ltr">{{ e.status ?? '—' }}</bdi></td>
              <td class="px-4 py-2 tabular">{{ formatDuration(e.elapsedMs) }}</td>
            </tr>
            <tr v-if="expanded === e.id">
              <td colspan="5" class="bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
                <div class="flex flex-wrap items-center gap-4">
                  <DateText :value="e.at" as="datetime" />
                  <span>{{ t('logs.' + e.kind) }}</span>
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
      <Pagination :page="page" :page-size="size" :total="results.length" :loading="isFetching" @update:page="page = $event" />
    </AsyncBoundary>
  </Card>
</template>
