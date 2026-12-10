<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useKpiSummary } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatPercent } from '@/lib/format'
import type { EnrichmentConfig } from './config'
import { activeRows, unregisteredTacBindings } from '../overview/kpiMetrics'
import { lensFilters } from '../overview/shared/filters'
import { useKept } from '../overview/shared/useKept'

/**
 * Every active row, accounted for: enriched from GSMA, the unknown-device sentinel, malformed IMEIs,
 * IMEIs no handset could carry, and well-formed IMEIs whose TAC GSMA does not know. The five sum
 * exactly to the total. The first and last are what the dashboard counts; this is where the three it
 * leaves out are shown.
 *
 * Unregistered TAC is computed from the exact counts, never from the coverage percentage: deriving it
 * from a figure rounded to three decimals put it about 30,000 rows off the true value, on the card
 * whose whole job is to report data quality accurately.
 */
const props = defineProps<WidgetViewProps<EnrichmentConfig>>()
const { t } = useI18n()

const active = useQueryActive(props)
const filters = computed(() => lensFilters(props.lens))
const query = useKpiSummary(filters, { enabled: active })
const kpi = useWidgetData(props, query, (raw) => (raw as SnapshotData<'quality.enrichment'>).kpi)
const { value: k, loading, updating } = useKept(kpi)
const total = computed(() => (k.value ? activeRows(k.value) : 0))

const rows = computed(() => {
  const s = k.value
  if (!s) return []
  const row = (key: string, value: number, tone: string, values: Record<string, string> = {}) => ({
    key,
    label: t(`dashboard.cards.enrichment.rows.${key}.label`),
    note: t(`dashboard.cards.enrichment.rows.${key}.note`, values),
    value,
    tone,
  })
  return [
    row('enriched', s.tacMatchedBindings, 'text-[var(--c-success-text)]', { share: formatPercent(s.tacCoveragePercent, 2) }),
    row('unknown', s.unknownDeviceBindings, 'text-[var(--c-warning-text)]'),
    row('malformed', s.malformedImeiBindings, 'text-[var(--c-danger-text)]'),
    row('invalid', s.invalidImeiBindings ?? 0, 'text-[var(--c-danger-text)]'),
    row('unregistered', unregisteredTacBindings(s), ''),
  ]
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">
      {{ t('dashboard.cards.enrichment.caption') }}
    </p>
    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="kpi.isError.value"
      :error="kpi.error.value"
      min-height="5rem"
      gap="none"
      @retry="kpi.refetch()"
    >
      <dl v-if="instance.config.display === 'figures'" class="grid min-h-0 flex-1 content-start gap-x-8 gap-y-4 overflow-auto sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="r in rows" :key="r.key">
          <dt class="text-xs text-[var(--c-text-muted)]">{{ r.label }}</dt>
          <dd class="mt-1 text-lg font-semibold tabular" :class="r.tone">{{ formatFull(r.value) }}</dd>
          <dd class="mt-0.5 text-xs text-[var(--c-text-secondary)]">{{ r.note }}</dd>
        </div>
      </dl>
      <div v-else class="min-h-0 flex-1 overflow-auto">
        <table class="w-full text-xs">
          <thead class="sticky top-0 bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
            <tr>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.enrichment.column.category') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.enrichment.column.bindings') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.enrichment.column.share') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.key" class="border-t align-top">
              <th scope="row" class="px-2 py-1.5 text-start font-normal">
                <span class="font-medium">{{ r.label }}</span>
                <span class="block text-2xs text-[var(--c-text-muted)]">{{ r.note }}</span>
              </th>
              <td class="tabular px-2 py-1.5 text-end">{{ formatFull(r.value) }}</td>
              <td class="tabular px-2 py-1.5 text-end">{{ total ? formatPercent((100 * r.value) / total, 2) : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </AsyncBoundary>
    <p v-if="k" class="shrink-0 border-t pt-2 text-xs text-[var(--c-text-muted)]">
      <I18nT keypath="dashboard.cards.enrichment.footer" scope="global">
        <template #total><span class="tabular font-medium text-[var(--c-text-secondary)]">{{ formatFull(total) }}</span></template>
      </I18nT>
    </p>
  </div>
</template>
