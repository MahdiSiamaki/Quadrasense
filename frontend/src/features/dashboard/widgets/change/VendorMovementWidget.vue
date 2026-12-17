<script setup lang="ts">
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useVendorMovement, type VendorRanking } from '@/api/dashboard'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import VendorMovementChart from '@/design-system/VendorMovementChart.vue'
import { resolveRange } from '@/features/dashboard/composables/lens'
import { useQueryActive, useWidgetData } from '@/features/dashboard/composables/useWidgetData'
import type { SnapshotData } from '@/features/dashboard/types/snapshot'
import { DASHBOARD_CONTEXT, type WidgetViewProps } from '@/features/dashboard/types/widget'
import { formatFull, formatPercentPlain, formatSigned, formatSignedDecimal, formatSignedPercent } from '@/lib/format'
import type { VendorMovementConfig } from './config'
import { useKept } from '../overview/shared/useKept'

/**
 * Vendors measured three ways - the old Vendors card, with its mode, limit and normalisation now in
 * the widget's config and its date range taken from the dashboard.
 *
 * - **Movement** counts add and remove *events* in the range. A SIM moved between two handsets thirty
 *   times contributes thirty of each and changes the population by nothing.
 * - **Share** is the population now.
 * - **Growth** compares the population against the first delivery, relative to the network.
 *
 * Only movement reads the date range; share and growth are fixed points (the first delivery and the
 * latest), so the range is not sent for them and the card does not claim it applies.
 */
const props = defineProps<WidgetViewProps<VendorMovementConfig>>()
const { t } = useI18n()

/** What each ranking counts, in the reader's language. */
const help = (rank: VendorRanking) => t(`dashboard.cards.vendorMovement.help.${rank}`)

const config = computed(() => props.instance.config)
const active = useQueryActive(props)
const context = inject(DASHBOARD_CONTEXT, null)
const window = computed(() =>
  config.value.rank === 'movement' ? resolveRange(props.lens.range, context?.dataThrough.value ?? null) : { from: null, to: null },
)

const filters = computed(() => ({
  rank: config.value.rank,
  from: window.value.from,
  to: window.value.to,
  limit: config.value.limit,
}))
const query = useVendorMovement(filters, { enabled: active })
const movement = useWidgetData(props, query, (raw) => (raw as SnapshotData<'change.vendorMovement'>).movement)
const { value: data, loading, updating } = useKept(movement)

/** Normalising share or growth is meaningless - both are already relative. */
const normalised = computed(() => config.value.rank === 'movement' && config.value.normalised)

/**
 * A signed figure, or a dash where there is none, written as the chart beside the table writes it - in the
 * reader's digits, with the reader's percent sign.
 */
function signedPercent(value: number | null): string {
  return value === null ? '—' : formatSignedPercent(value, 2)
}

function signedPoints(value: number | null): string {
  return value === null ? '—' : t('vendorMovement.points', { n: formatSignedDecimal(value, 2) })
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3" :aria-busy="updating">
    <p v-if="instance.subtitle === null" class="text-xs text-[var(--c-text-muted)]">{{ help(config.rank) }}</p>

    <AsyncBoundary
      class="min-h-0 flex-1"
      :is-loading="loading"
      :is-error="movement.isError.value"
      :error="movement.error.value"
      :is-empty="!loading && (data?.rows.length ?? 0) === 0"
      min-height="10rem"
      gap="none"
      @retry="movement.refetch()"
    >
      <div v-if="data" :data-card-plot="config.display === 'chart' ? 'bars' : undefined" class="min-h-0 flex-1">
        <VendorMovementChart class="flex min-h-full flex-col justify-between"
          v-if="config.display === 'chart'"
          :rows="data.rows"
          :ranking="config.rank"
          :normalised="normalised"
          :network-change-percent="data.networkChangePercent"
        />
        <table v-else class="w-full text-xs">
          <thead class="sticky top-0 bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
            <tr v-if="config.rank === 'movement'">
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.vendorMovement.column.vendor') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.adds') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.removes') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">
                {{ t(normalised ? 'dashboard.cards.vendorMovement.column.netShare' : 'dashboard.cards.vendorMovement.column.netEvents') }}
              </th>
            </tr>
            <tr v-else-if="config.rank === 'share'">
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.vendorMovement.column.vendor') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.activeBindings') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.share') }}</th>
            </tr>
            <tr v-else>
              <th scope="col" class="px-2 py-1.5 font-medium">{{ t('dashboard.cards.vendorMovement.column.vendor') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.change') }}</th>
              <th scope="col" class="px-2 py-1.5 text-end font-medium">{{ t('dashboard.cards.vendorMovement.column.vsNetwork') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in data.rows" :key="r.vendor" class="border-t">
              <!-- A vendor is stored as GSMA names it, and keeps its own direction. -->
              <td class="px-2 py-1.5 [overflow-wrap:anywhere]"><bdi>{{ r.vendor }}</bdi></td>
              <template v-if="config.rank === 'movement'">
                <td class="tabular px-2 py-1.5 text-end">{{ formatFull(r.added) }}</td>
                <td class="tabular px-2 py-1.5 text-end">{{ formatFull(r.removed) }}</td>
                <td class="tabular px-2 py-1.5 text-end">
                  {{ normalised ? signedPercent(r.netPercentOfPopulation) : formatSigned(r.net) }}
                </td>
              </template>
              <template v-else-if="config.rank === 'share'">
                <td class="tabular px-2 py-1.5 text-end">{{ formatFull(r.population) }}</td>
                <td class="tabular px-2 py-1.5 text-end">{{ formatPercentPlain(r.sharePercent, 2) }}</td>
              </template>
              <template v-else>
                <td class="tabular px-2 py-1.5 text-end">{{ signedPercent(r.populationChangePercent) }}</td>
                <td class="tabular px-2 py-1.5 text-end">{{ signedPoints(r.vsNetworkPoints) }}</td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
    </AsyncBoundary>

    <div v-if="data" class="shrink-0 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
      <p v-if="config.rank === 'growth'">
        <I18nT keypath="dashboard.cards.vendorMovement.network" scope="global">
          <template #start><span class="tabular">{{ formatFull(data.networkPopulationAtStart) }}</span></template>
          <template #end><span class="tabular">{{ formatFull(data.networkPopulation) }}</span></template>
          <template #change><span class="tabular">{{ formatPercentPlain(data.networkChangePercent, 2) }}</span></template>
          <template #against><em>{{ t('dashboard.cards.vendorMovement.against') }}</em></template>
        </I18nT>
        <!-- Vue drops a line break between two components, so the space before the warning is written out. -->
        <template v-if="data.startIsInitialDump">{{ ' ' }}<span class="text-[var(--c-warning-text)]">{{
          t('dashboard.cards.vendorMovement.initialDump')
        }}</span></template>
      </p>
      <p v-else-if="config.rank === 'share'">
        <I18nT keypath="dashboard.cards.vendorMovement.shareNote" scope="global">
          <template #n><span class="tabular">{{ formatFull(data.networkPopulation) }}</span></template>
        </I18nT>
      </p>
      <p v-else>
        <I18nT keypath="dashboard.cards.vendorMovement.over" scope="global">
          <template #dates>
            <DateText v-if="data.from && data.to" :value="data.from" :to="data.to" />
            <I18nT v-else-if="data.from || data.to" keypath="dashboard.cards.vendorMovement.openRange" scope="global">
              <template #from><DateText :value="data.from" empty="…" /></template>
              <template #to><DateText :value="data.to" empty="…" /></template>
            </I18nT>
            <I18nT v-else-if="data.earliestAvailable && data.latestAvailable" keypath="dashboard.cards.vendorMovement.allOf" scope="global">
              <template #dates><DateText :value="data.earliestAvailable" :to="data.latestAvailable" /></template>
            </I18nT>
            <template v-else>{{ t('dashboard.cards.vendorMovement.allDays') }}</template>
          </template>
        </I18nT>
        <template v-if="normalised">{{ ' ' + t('dashboard.cards.vendorMovement.normalisedNote') }}</template>
        <template v-else>{{ ' ' }}<I18nT keypath="dashboard.cards.vendorMovement.eventsNote" scope="global">
            <template #events><em>{{ t('dashboard.cards.vendorMovement.events') }}</em></template>
          </I18nT></template>
      </p>
    </div>
  </div>
</template>
