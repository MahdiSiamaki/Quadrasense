<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { useNtn, type PlanningFilter, type PlanningModelTrendPoint } from '@/api/planning'
import Card from '@/design-system/Card.vue'
import { formatFull, formatPercent } from '@/lib/format'
import PlanningBreakdown from './PlanningBreakdown.vue'
import PlanningTrendChart from './PlanningTrendChart.vue'
import { trendPoint, type TrendPoint } from './trend'

const { t } = useI18n()

/**
 * N6 - satellite capability, from the GSMA record's ntnConnectivity and its band list
 * (docs/architecture/19-network-planning.md).
 *
 * 3GPP NTN and a proprietary satellite radio are different technologies and kept apart; a record
 * that says nothing is "not stated", never "no". Capability is not service: the operator's files hold
 * no satellite subscription, so nothing here says who uses one.
 */
const props = defineProps<{
  run: number
  filter: PlanningFilter
  canExport: boolean
  canOpenDevice: boolean
}>()

const ntn = useNtn(() => props.run, () => props.filter, true)
const data = computed(() => ntn.data.value ?? null)
const chosen = ref('ntn')

const COLORS: Record<string, string> = {
  ntn: '--viz-1',
  satellite: '--viz-4',
  'not-capable': '--viz-5',
  'not-stated': '--viz-null',
  'not-classified': '--viz-8',
}

const series = computed(() => [
  ...(data.value?.classes ?? []).map((c) => ({ key: c.class, label: serviceText(c.label), color: COLORS[c.class] ?? '--viz-null' })),
  { key: 'not-classified', get label() { return t('screens.planning.notClassifiable') }, color: COLORS['not-classified']! },
])

function modelPoints(points: PlanningModelTrendPoint[]) {
  const bySeq = new Map<number, TrendPoint>()
  for (const p of points) {
    const entry = bySeq.get(p.sequence) ?? trendPoint(p.sequence, p.date)
    entry.values[p.class] = (entry.values[p.class] ?? 0) + p.bindings
    bySeq.set(p.sequence, entry)
  }
  return [...bySeq.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
}
</script>

<template>
  <div class="flex flex-col gap-4" :class="{ 'opacity-60': ntn.isPlaceholderData?.value }">
    <FilterResults :count="data?.totalNumbers" :pending="ntn.isPlaceholderData?.value" :revision="ntn.dataUpdatedAt?.value" />
    <Notice v-if="ntn.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
    <template v-else-if="data">
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          v-for="c in data.classes"
          :key="c.class"
          type="button"
          class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)]"
          :class="chosen === c.class ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''"
          :aria-pressed="chosen === c.class"
          @click="chosen = c.class"
        >
          <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
            <span class="size-2 rounded-full" :style="{ background: `var(${COLORS[c.class]})` }" aria-hidden="true" />
            {{ serviceText(c.label) }}
          </p>
          <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(c.numbers) }} <span class="text-sm font-normal text-[var(--c-text-secondary)]">{{ t('screens.planning.estimated') }}</span></p>
          <p class="tabular text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.planning.classFigures', { share: formatPercent(c.sharePercent), bindings: formatFull(c.bindings), handsets: formatFull(c.handsets) }) }}
          </p>
        </button>
      </div>
      <p class="text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.planning.ntnScope', { total: formatFull(data.totalNumbers), bindings: formatFull(data.notClassified.bindings) }) }}
      </p>

      <div v-for="n in data.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
        <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
        <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
      </div>

      <div class="grid gap-3 lg:grid-cols-3">
        <Card
          v-for="block in [
            { title: t('phrases.ntnNetwork'), rows: data.byMode },
            { title: t('phrases.ntnOrbit'), rows: data.byOrbit },
            { title: t('phrases.ntnBands'), rows: data.byBand },
          ]"
          :key="block.title"
          :title="block.title"
          :subtitle="t('screens.planning.numbersHoldingSuchAModelEstimated')"
          flush
        >
          <DataTable :label="block.title" :rows="block.rows" :row-key="r => r.key" compact>
            <template #cells="{ row: r }">
              <td>{{ serviceText(r.label) }}</td>
              <td class="tabular text-end">{{ formatFull(r.numbers) }}</td>
            </template>
            <template #summary v-if="!block.rows.length">
              <td class="text-[var(--c-text-muted)]">{{ t('screens.planning.noNTNModelOnTheNetwork') }}</td>
            </template>
          </DataTable>
        </Card>
      </div>

      <Card :title="t('screens.planning.bindingsOnEachClassPerDelivery')" :subtitle="t('screens.planning.perModelFromTheDashboardSOwn')">
        <PlanningTrendChart :points="modelPoints(data.modelTrend)" :series="series" :unit="t('units.bindings')" />
      </Card>

      <Card :title="t('screens.planning.whoHoldsWhat', { v0: serviceText(data.classes.find((c) => c.class === chosen)?.label) })">
        <PlanningBreakdown
          view="ntn"
          :planning-class="chosen"
          :run="run"
          :filter="filter"
          :can-export="canExport"
          :can-open-device="canOpenDevice"
        />
      </Card>
    </template>
    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
