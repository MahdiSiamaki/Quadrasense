<script setup lang="ts">
import { computed, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { ApiError, saveFile } from '@/api/client'
import {
  useExplorerCatalogue,
  useExplorerExport,
  useExplorerRun,
  type ExplorerFilter,
  type ExplorerQueryRequest,
  type ExplorerValue,
  type PlanVerdict,
} from '@/api/explorer'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import WidgetBars from '../../components/WidgetBars.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { daysBefore } from '@/features/explorer/model'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatDateBoth, formatFull } from '@/lib/format'
import type { ExplorerAggregateConfig } from './config'

/**
 * A saved aggregate Explorer question - counts by group - run on request.
 *
 * Runs only when a person presses Run: each run is the Explorer's own audited, budgeted request, some
 * cost seconds of server time, and none may re-run by itself on focus, Refresh or in an export. The
 * query names no identifier (the server refused it on save otherwise), so anyone the dashboard is
 * shared with and who holds explorer.query can run it as themselves.
 *
 * "Last N days" is stored as N and counted back from the event log's last day when it runs, the way
 * every relative range on a dashboard counts back from the data, never from today.
 */
const props = defineProps<WidgetViewProps<ExplorerAggregateConfig>>()
const { t, te } = useI18n()

const { can } = useAuth()
const config = computed(() => props.instance.config)
const catalogue = useExplorerCatalogue()
const dataThrough = computed(() => catalogue.data.value?.dataThrough ?? null)
const run = useExplorerRun()
const exporter = useExplorerExport()
const result = computed(() => run.data.value ?? null)

const window = computed(() => {
  const q = config.value.query
  const n = config.value.lastDays
  if (!q || q.dataset !== 'Events' || !n || !dataThrough.value) return null
  return { from: daysBefore(dataThrough.value, n - 1), to: dataThrough.value }
})

function request(): ExplorerQueryRequest | null {
  const q = config.value.query
  if (!q) return null
  let where = q.where ?? null
  if (window.value) {
    const range: ExplorerFilter = { field: 'date', operator: 'Between', values: [window.value.from, window.value.to] }
    where = where ? { logic: 'And', children: [range, where] } : range
  }
  return { ...q, where, page: 1, pageSize: config.value.rows }
}

const waitingForDates = computed(() => config.value.query?.dataset === 'Events' && !!config.value.lastDays && !dataThrough.value)
const canRun = computed(() => config.value.query !== null && props.mode !== 'export' && !waitingForDates.value)

function go() {
  const r = request()
  if (r && canRun.value) run.mutate(r)
}

async function exportCsv() {
  const r = request()
  if (!r) return
  const file = await exporter.mutateAsync(r)
  saveFile(file, 'explorer-aggregate.csv')
}

// A result is true only of the query it ran: a change clears it.
watch(() => JSON.stringify(config.value), () => run.reset())

const error = computed(() => {
  const e = run.error.value ?? exporter.error.value
  if (!e) return null
  if (e instanceof ApiError) return e.fieldErrors[0]?.message ?? e.problem?.detail ?? e.problem?.title ?? e.message
  return t('dashboard.cards.explorer.loadError')
})

const measureNames = computed(() => new Set((config.value.query?.measures ?? []).map((m) => m.name)))

/** A cell as plain text. The table writes its dates with DateText; a bar's name has no hover, so it has both calendars. */
function cell(value: ExplorerValue, type: string): string {
  if (value === null) return '—'
  if (typeof value === 'number') return formatFull(value)
  if (type === 'Date' && typeof value === 'string') return formatDateBoth(value)
  return String(value)
}

/** A bar chart needs one group column and a numeric measure; otherwise the table is drawn. */
const bars = computed(() => {
  const r = result.value
  if (!r || config.value.display !== 'bar') return null
  const groups = r.columns.map((c, i) => ({ c, i })).filter(({ c }) => !measureNames.value.has(c.name))
  const measure = r.columns.map((c, i) => ({ c, i })).find(({ c }) => measureNames.value.has(c.name) && c.type === 'Number')
  if (groups.length !== 1 || !measure) return null
  const g = groups[0]!
  const rows = r.rows.map((row) => ({ key: cell(row[g.i] ?? null, g.c.type), count: Number(row[measure.i] ?? 0) }))
  const total = rows.reduce((s, x) => s + x.count, 0) || 1
  return { unit: measure.c.label, rows: rows.map((x) => ({ ...x, percent: (100 * x.count) / total })) }
})

const dataset = computed(() => t(config.value.query?.dataset === 'Events' ? 'dashboard.cards.explorer.dataset.events' : 'dashboard.cards.explorer.dataset.bindings'))

/** How heavy the query was, by the plan's code; the code itself for one this card does not know. */
function verdict(code: PlanVerdict): string {
  const key = `dashboard.cards.explorer.verdict.${code}`
  return te(key) ? t(key) : String(code).toLowerCase()
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <p class="min-w-0 text-xs text-[var(--c-text-secondary)]">
        <I18nT v-if="config.query && window" keypath="dashboard.cards.explorer.headingRange" scope="global">
          <template #dataset>{{ dataset }}</template>
          <template #range><DateText :value="window.from" :to="window.to" /></template>
        </I18nT>
        <template v-else-if="config.query">{{ t('dashboard.cards.explorer.heading', { dataset }) }}</template>
        <template v-else>{{ t('dashboard.cards.explorer.noQuery') }}</template>
      </p>
      <div class="flex shrink-0 gap-2">
        <Button
          v-if="result && can(Permission.DataExport)"
          type="button"
          size="sm"
          variant="ghost"
          :disabled="exporter.isPending.value || result.total === 0"
          @click="exportCsv"
        >
          {{ t(exporter.isPending.value ? 'dashboard.cards.run.exporting' : 'dashboard.cards.run.export') }}
        </Button>
        <Button type="button" size="sm" :disabled="!canRun || run.isPending.value" @click="go">
          {{ t(run.isPending.value ? 'dashboard.cards.run.running' : result ? 'dashboard.cards.run.runAgain' : 'dashboard.cards.run.run') }}
        </Button>
      </div>
    </div>

    <!-- The API's refusal is its own sentence, English until the API's words are translated (doc 22, step 5). -->
    <p v-if="error" class="rounded-[var(--radius-md)] border px-3 py-2 text-xs text-[var(--c-text-secondary)]" role="alert"><bdi>{{ error }}</bdi></p>
    <p v-else-if="!result && !run.isPending.value && config.query" class="py-6 text-center text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.explorer.prompt') }}
    </p>

    <AsyncBoundary v-if="result || run.isPending.value" :class="bars ? 'shrink-0' : 'min-h-0 flex-1'" :is-loading="run.isPending.value && !result" :is-error="false" min-height="6rem" gap="none">
      <div v-if="bars" class="relative">
        <WidgetBars :data="bars.rows" :unit="bars.unit" height="auto" :selectable="false" />
      </div>
      <div v-else-if="result" class="min-h-0 flex-1 overflow-auto rounded-[var(--radius-md)] border">
        <table class="w-full text-xs" :aria-busy="run.isPending.value">
          <thead class="sticky top-0 bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
            <tr>
              <!-- A column is a measure a person named or a field the catalogue names, in its own direction. -->
              <th v-for="c in result.columns" :key="c.name" scope="col" class="px-2 py-1.5 font-medium" :class="measureNames.has(c.name) ? 'text-end' : ''">
                <bdi>{{ c.label }}</bdi>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="result.rows.length === 0">
              <td :colspan="result.columns.length" class="px-2 py-6 text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.explorer.nothing') }}</td>
            </tr>
            <tr v-for="(row, i) in result.rows" :key="i" class="border-t">
              <td v-for="(c, j) in result.columns" :key="c.name" class="px-2 py-1.5" :class="measureNames.has(c.name) ? 'tabular text-end' : ''">
                <DateText v-if="c.type === 'Date' && typeof row[j] === 'string'" :value="row[j] as string" />
                <bdi v-else-if="typeof row[j] === 'string'">{{ cell(row[j] ?? null, c.type) }}</bdi>
                <template v-else>{{ cell(row[j] ?? null, c.type) }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AsyncBoundary>

    <p v-if="result" class="shrink-0 text-2xs text-[var(--c-text-muted)]">
      {{
        t(
          config.display === 'bar' && !bars ? 'dashboard.cards.explorer.groupsAsTable' : 'dashboard.cards.explorer.groups',
          { shown: formatFull(result.rows.length), n: formatFull(result.total) },
          result.total,
        )
      }}
      {{
        t(
          'dashboard.cards.explorer.exact',
          { n: formatFull(result.rowsRead), time: t('duration.ms', { n: formatFull(result.elapsedMs) }), verdict: verdict(result.plan.verdict) },
          result.rowsRead,
        )
      }}
      <I18nT v-if="dataThrough" keypath="dashboard.page.dataThrough" scope="global">
        <template #date><DateText :value="dataThrough" /></template>
      </I18nT>
    </p>
  </div>
</template>
