<script setup lang="ts">
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed } from 'vue'
import type { ExplorerColumn, ExplorerResult, ExplorerValue } from '@/api/explorer'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { formatFull, formatImei, formatMsisdn } from '@/lib/format'
import type { SortDraft } from './model'
import DerivedIccid from '@/features/lookup/DerivedIccid.vue'

const { t } = useI18n()

/**
 * A page of Explorer results.
 *
 * Numbers, SIMs, handsets and TACs are buttons: choosing one opens its summary beside the
 * grid, in the page - never in the address bar, where an identifier would reach history and
 * logs. A masked value is plain text, because a redacted identifier cannot be looked up.
 *
 * Headers sort on the server, not in the browser: this page is a slice of up to 10,000 rows,
 * and sorting a slice reorders the wrong rows.
 */
const props = defineProps<{
  result: ExplorerResult
  /** Groups and measures rather than rows: decides the word under the count. */
  grouped: boolean
  sort: SortDraft[]
  loading: boolean
  canExport: boolean
  exporting: boolean
}>()

const emit = defineEmits<{
  sort: [sort: SortDraft[]]
  page: [page: number]
  drill: [identifier: string]
  export: []
}>()

const DRILL_LENGTH: Record<string, number> = { Msisdn: 10, Imsi: 15, Imei: 14, Tac: 8 }

function drillable(value: ExplorerValue, column: ExplorerColumn): value is string {
  const length = DRILL_LENGTH[column.type]
  return !column.masked && length !== undefined && typeof value === 'string' && value.length === length && /^\d+$/.test(value)
}

function display(value: ExplorerValue, column: ExplorerColumn): string {
  if (value === null) return '—'
  switch (column.type) {
    case 'Msisdn':
      return column.masked ? String(value) : formatMsisdn(String(value))
    case 'Imei':
      return column.masked ? String(value) : formatImei(String(value))
    case 'Boolean':
      return column.name === 'active' ? (value ? t('screens.users.active2') : t('screens.explorer.ended2')) : value ? t('screens.devices.yes') : t('screens.devices.no')
    case 'Number':
      return typeof value === 'number' ? formatFull(value) : String(value)
    default:
      return String(value)
  }
}

/** Why a cell is empty, where the reason is known and matters. */
function emptyReason(column: ExplorerColumn): string | null {
  if (column.name === 'lastChangeDate') return t('screens.devices.dumpOnly')
  if (['brand', 'model', 'manufacturer', 'deviceType', 'operatingSystem'].includes(column.name)) return t('screens.explorer.notInGSMA')
  return null
}

const numeric = (column: ExplorerColumn) => column.type === 'Number'
const digits = (column: ExplorerColumn) => ['Msisdn', 'Imsi', 'Imei', 'Tac'].includes(column.type)

const masked = computed(() => props.result.columns.some((c) => c.masked))
const truncated = computed(() => props.result.total > props.result.reachable)

function sortState(name: string): 'ascending' | 'descending' | 'none' {
  const first = props.sort[0]
  if (first?.field !== name) return 'none'
  return first.descending ? 'descending' : 'ascending'
}

/** First click: largest or latest first for counts and dates, A-Z otherwise. Second click: reverse. */
function toggleSort(column: ExplorerColumn) {
  const state = sortState(column.name)
  const descending = state === 'none' ? column.type === 'Number' || column.type === 'Date' : state === 'ascending'
  emit('sort', [{ field: column.name, descending }])
}
</script>

<template>
  <div class="flex flex-col">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
      <p class="tabular text-xs text-[var(--c-text-secondary)]" role="status">
        <span class="font-semibold text-[var(--c-text)]">{{ formatFull(result.total) }}</span>
        {{ grouped ? (result.total === 1 ? t('screens.explorer.group') : t('screens.explorer.groups')) : result.total === 1 ? t('screens.explorer.row') : t('charts.feedTrend.axisRows') }}
        <span class="text-[var(--c-text-muted)]">
          · {{ formatFull(result.elapsedMs) }} {{ t('screens.devices.ms2') }} {{ formatFull(result.rowsRead) }} {{ t('screens.explorer.rowsRead') }}
        </span>
      </p>

      <Button
        size="sm"
        :disabled="!canExport || result.total === 0"
        :pending="exporting"
        :title="canExport ? t('screens.explorer.upToTheFirstRowsAsCSV', { v0: formatFull(result.reachable) }) : t('screens.explorer.exportingNeedsTheDataExportPermission')"
        @click="emit('export')"
      >
        {{ t('dashboard.cards.run.export') }}
      </Button>
    </div>

    <p
      v-if="truncated"
      class="border-b bg-[var(--c-warning-subtle)] px-4 py-1.5 text-2xs text-[var(--c-warning-text)]"
    >
      {{ t('screens.explorer.pagingReachesTheFirst') }} {{ formatFull(result.reachable) }} {{ t('screens.security.of') }} {{ formatFull(result.total) }}{{ t('screens.explorer.narrowTheQueryToSeeTheRest') }}
    </p>

    <p
      v-if="masked"
      class="border-b bg-[var(--c-warning-subtle)] px-4 py-1.5 text-2xs text-[var(--c-warning-text)]"
    >
      {{ t('screens.explorer.identifiersAreMaskedYourAccountDoesNot') }} <code dir="ltr" class="font-mono">identifier.reveal</code>{{ t('screens.explorer.soTheServerRedactedThemBeforeSending') }}
    </p>

    <div v-if="result.rows.length === 0" class="px-4 py-10 text-center text-sm text-[var(--c-text-secondary)]">
      {{ t('dashboard.cards.explorer.nothing') }}
    </div>

    <div v-else class="overflow-x-auto transition-opacity" :class="loading ? 'opacity-60' : ''">
      <table class="w-full text-start text-sm">
        <thead class="border-b text-2xs tracking-wide text-[var(--c-text-muted)] uppercase">
          <tr>
            <th
              v-for="column in result.columns"
              :key="column.name"
              scope="col"
              class="px-4 py-2 font-medium whitespace-nowrap"
              :class="numeric(column) ? 'text-end' : ''"
              :aria-sort="sortState(column.name)"
            >
              <button
                type="button"
                class="inline-flex items-center gap-1 uppercase hover:text-[var(--c-text)]"
                :title="t('screens.explorer.sortBy', { v0: serviceText(column.label) })"
                :aria-label="t('screens.explorer.sortBy', { v0: serviceText(column.label) })"
                @click="toggleSort(column)"
              >
                {{ serviceText(column.label) }}
                <span aria-hidden="true" class="w-2">
                  {{ sortState(column.name) === 'ascending' ? '↑' : sortState(column.name) === 'descending' ? '↓' : '' }}
                </span>
              </button>
            </th>
          </tr>
        </thead>

        <tbody class="divide-y">
          <tr v-for="(row, r) in result.rows" :key="r" class="hover:bg-[var(--c-surface-hover)]">
            <td
              v-for="(column, c) in result.columns"
              :key="column.name"
              class="px-4 py-1.5 whitespace-nowrap"
              :class="[
                numeric(column) ? 'tabular text-end' : '',
                digits(column) ? 'tabular font-mono text-xs' : '',
              ]"
            >
              <button
                v-if="drillable(row[c] ?? null, column)"
                type="button"
                class="hover:text-[var(--c-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--c-accent)]"
                :title="t('screens.explorer.openThis', { v0: serviceText(column.label).toLowerCase() })"
                :aria-label="t('screens.explorer.open', { v0: serviceText(column.label).toLowerCase(), v1: display(row[c] ?? null, column) })"
                @click="emit('drill', row[c] as string)"
              >
                <IdentifierText :value="String(row[c])" :kind="column.type" />
              </button>
              <span
                v-else-if="(row[c] ?? null) === null && emptyReason(column)"
                class="text-xs text-[var(--c-text-muted)]"
              >
                {{ emptyReason(column) }}
              </span>
              <span
                v-else-if="column.name === 'active'"
                class="inline-flex items-center gap-1.5 text-xs"
                :style="{ color: row[c] ? 'var(--c-text-secondary)' : 'var(--c-text-muted)' }"
              >
                <span
                  class="size-1.5 rounded-full"
                  :style="{ backgroundColor: row[c] ? 'var(--c-success)' : 'var(--c-text-muted)' }"
                  aria-hidden="true"
                />
                {{ display(row[c] ?? null, column) }}
              </span>
              <DateText v-else-if="column.type === 'Date'" :value="row[c] === null || row[c] === undefined ? null : String(row[c])" />
              <IdentifierText
                v-else-if="digits(column) && (row[c] ?? null) !== null"
                :value="String(row[c])"
                :kind="column.masked ? null : column.type"
              />
              <template v-else>{{ display(row[c] ?? null, column) }}</template>
              <DerivedIccid v-if="column.type === 'Imsi'" :imsi="typeof row[c] === 'string' ? (row[c] as string) : null" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <Pagination
      v-if="result.reachable > result.pageSize"
      :page="result.page"
      :page-size="result.pageSize"
      :total="result.reachable"
      :loading="loading"
      @update:page="(p) => emit('page', p)"
    />
  </div>
</template>
