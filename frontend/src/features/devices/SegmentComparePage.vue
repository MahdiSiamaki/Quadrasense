<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ABILITIES, useModelTags, useSegmentComparison, type SegmentSide } from '@/api/catalogue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import DataTable from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import PlanningTrendChart from '@/features/planning/PlanningTrendChart.vue'
import { trendPoint } from '@/features/planning/trend'
import { deviceName } from '@/lib/device-name'
import { formatFull, formatPercent, formatSignedPercent } from '@/lib/format'
import { ABILITY_NAME, filterText } from './modelFilter'

/** Two segments beside each other: the same measures of each, their bindings over time, and what is in both. */
const { t } = useI18n()
const route = useRoute()
const ids = computed<[number, number] | null>(() => {
  const [first, second] = [Number(route.query['first']), Number(route.query['second'])]
  return first && second ? [first, second] : null
})
const comparison = useSegmentComparison(ids)
const tags = useModelTags()
const data = computed(() => comparison.data.value)
const points = computed(() => (data.value?.points ?? []).map((p) => ({ ...trendPoint(p.sequence, p.date), values: { first: p.first, second: p.second } })))
const series = computed(() => (data.value ? [{ key: 'first', label: data.value.sides[0].name, color: '--viz-1' }, { key: 'second', label: data.value.sides[1].name, color: '--viz-2' }] : []))
const share = (n: number, of: number) => formatPercent(of ? (n / of) * 100 : 0)
const measures = computed(() => [
  { key: 'what', label: t('segments.what'), of: (s: SegmentSide) => filterText(s.filter, tags.data.value) },
  { key: 'models', label: t('segments.models'), of: (s: SegmentSide) => formatFull(s.models) },
  { key: 'bindings', label: t('dashboard.lens.units.bindings'), of: (s: SegmentSide) => formatFull(s.bindings) },
  { key: 'share', label: t('segments.share'), of: (s: SegmentSide) => formatPercent(s.sharePercent) },
  { key: 'change', label: t('dashboard.cards.vendorMovement.column.change'), of: (s: SegmentSide) => formatSignedPercent(((s.bindings - s.bindingsAtStart) / s.bindingsAtStart) * 100, 1) },
  { key: 'handsets', label: t('dashboard.lens.units.handsets'), of: (s: SegmentSide) => formatFull(s.handsets) },
  { key: 'sims', label: t('dashboard.cards.risk.deviceTypes.unit.sims'), of: (s: SegmentSide) => formatFull(s.sims) },
  ...ABILITIES.map((key) => ({ key, label: ABILITY_NAME[key](), of: (s: SegmentSide) => share(s.abilities[key], s.bindings) })),
])
const top = (s: SegmentSide) => s.top.map((m) => ({ key: deviceName(m.brand, m.model)!, count: m.bindings, percent: (m.bindings / s.bindings) * 100 }))
</script>

<template>
  <PageHeader fresh :title="t('segments.compareTitle')" article="devices" :parent="{ label: t('segments.tab'), to: '/devices/segments' }" />
  <AsyncBoundary :is-loading="comparison.isPending.value" :is-error="comparison.isError.value" :error="comparison.error.value" min-height="20rem" @retry="comparison.refetch()">
    <div v-if="data" class="flex flex-col gap-5">
      <Card flush>
        <div class="relative overflow-x-auto">
          <DataTable :label="t('segments.compareTitle')" :rows="measures" :row-key="(m) => m.key">
            <template #headers>
              <th scope="col" class="w-1/5 font-medium">{{ t('compare.what') }}</th>
              <th v-for="s in data.sides" :key="s.id" scope="col" class="w-2/5 font-medium"><RouterLink :to="`/devices?segment=${s.id}`" class="text-sm text-[var(--c-accent)] hover:underline"><bdi>{{ s.name }}</bdi></RouterLink></th>
            </template>
            <template #cells="{ row: m }">
              <th scope="row" class="text-start font-normal text-[var(--c-text-secondary)]">
                <I18nT v-if="m.key === 'change'" keypath="segments.change" scope="global"><template #day><DateText :value="data.start" /></template></I18nT><template v-else>{{ m.label }}</template>
              </th>
              <td v-for="s in data.sides" :key="s.id" class="tabular">{{ m.of(s) }}</td>
            </template>
          </DataTable>
        </div>
        <p v-if="data.both.models" class="border-t px-4 py-2 text-xs text-[var(--c-text-secondary)]">{{ t('segments.bothText', { n: formatFull(data.both.models), bindings: formatFull(data.both.bindings) }, data.both.models) }}</p>
      </Card>
      <Card :title="t('segments.compareChart')"><PlanningTrendChart :points="points" :series="series" :unit="t('dashboard.lens.units.bindings')" /></Card>
      <div class="grid gap-5 lg:grid-cols-2">
        <Card v-for="s in data.sides" :key="s.id" :title="s.name" flush><DimensionTable :rows="top(s)" :header="t('segments.top')" :selectable="false" /></Card>
      </div>
    </div>
  </AsyncBoundary>
</template>
