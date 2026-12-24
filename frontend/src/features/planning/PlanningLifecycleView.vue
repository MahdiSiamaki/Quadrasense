<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import { serviceText } from '@/i18n/service'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { saveFile } from '@/api/client'
import { useLifecycle, useLifecycleExport, type LifecycleTable, type PlanningFilter } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull, formatPercent } from '@/lib/format'
import HelpTip from '@/design-system/HelpTip.vue'
import PlanningAgeNumbers from './PlanningAgeNumbers.vue'
import PlanningBrandsCard from './PlanningBrandsCard.vue'

const { t } = useI18n()

/**
 * N4 - handset lifecycle (docs/architecture/19-network-planning.md section 6).
 *
 * A change of handset is a successor within the windows the product owner set on 2026-10-27: the old
 * handset gone at most 7 days after the new one arrived, or at most 30 days before. Two handsets used
 * side by side are not a change, a phone's two IMEIs are one handset, and a spell still running is
 * followed only as far as the data goes - so the cohort shares are Kaplan-Meier estimates, and a
 * horizon nobody was followed to is shown as not yet observable, never as zero.
 */
const props = defineProps<{
  run: number
  filter: PlanningFilter
  /** data.export: each table can be saved as CSV. */
  canExport: boolean
}>()

const lifecycle = useLifecycle(() => props.run, () => props.filter, true)
const data = computed(() => lifecycle.data.value ?? null)

const by = ref<'vendor' | 'model'>('vendor')
const BY = [
  { value: 'vendor' as const, get label() { return t('dashboard.lens.filters.vendor') } },
  { value: 'model' as const, get label() { return t('risk.columns.model') } },
]
const moves = computed(() => (by.value === 'vendor' ? data.value?.vendorMoves : data.value?.modelMoves) ?? [])

const exporter = useLifecycleExport()
async function exportCsv(table: LifecycleTable) {
  const file = await exporter.mutateAsync({ table, runId: props.run, ...props.filter })
  saveFile(file, `planning-lifecycle-${table}.csv`)
}
/** The four buttons share one request: only the one pressed waits for it. */
const saving = (table: LifecycleTable) => exporter.isPending.value && exporter.variables.value?.table === table
const ready = computed(() => !!lifecycle.data.value && !lifecycle.isPlaceholderData?.value && !lifecycle.isError.value)
const movesTable = computed<LifecycleTable>(() => (by.value === 'vendor' ? 'vendor-moves' : 'model-moves'))

function pct(value: number | null) {
  return value === null ? '—' : formatPercent(value)
}
</script>

<template>
  <div class="flex flex-col gap-4" :class="{ 'opacity-60': lifecycle.isPlaceholderData?.value }">
    <FilterResults :count="data?.built ? data.changes : undefined" :pending="lifecycle.isPlaceholderData?.value" :revision="lifecycle.dataUpdatedAt?.value" />
    <Notice v-if="lifecycle.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
    <Notice v-else-if="data && !data.built">
      <p class="font-medium">{{ t('screens.planning.notBuiltForThisDeliveryYet') }}</p>
      <p v-for="n in data.noData" :key="n.topic" class="mt-1 text-xs text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
    </Notice>
    <template v-else-if="data">
      <Notice v-if="data.pairedModels === null" tone="warning">{{ t('lifecyclePairs.notYet') }}</Notice>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="k in data.kinds" :key="k.kind" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4">
          <p class="text-xs text-[var(--c-text-secondary)]">{{ serviceText(k.label) }}</p>
          <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(k.changes) }}</p>
          <p class="tabular text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.changeShare', { share: formatPercent(k.sharePercent) }) }}</p>
        </div>
      </div>
      <p class="text-2xs text-[var(--c-text-muted)]">
        <I18nT
          :keypath="data.firstMonth
            ? data.filtered ? 'screens.planning.changePeriodFiltered' : 'screens.planning.changePeriod'
            : data.filtered ? 'screens.planning.changeCountFiltered' : 'screens.planning.changeCount'"
          scope="global" :plural="data.changes"
        >
          <template #n>{{ formatFull(data.changes) }}</template>
          <template #from><bdi>{{ data.firstMonth }}</bdi></template>
          <template #to><bdi>{{ data.lastMonth }}</bdi></template>
        </I18nT>{{ ' ' }}
        {{ t('screens.planning.changeRule') }}
        <template v-if="data.notAssessedNumbers">
          {{ ' ' }}{{ t('screens.planning.excludedNumbers', { n: formatFull(data.notAssessedNumbers) }, data.notAssessedNumbers) }}
        </template>
        <template v-if="data.pairedModels">
          {{ ' ' }}{{ t('lifecyclePairs.counted', { n: formatFull(data.pairedModels) }, data.pairedModels) }}
          <RouterLink to="/help/two-imeis" class="text-[var(--c-accent)] hover:underline">{{ t('imeiPairs.how') }}</RouterLink>
        </template>
      </p>

      <div v-for="n in data.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
        <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
        <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
      </div>

      <PlanningBrandsCard :run="run" :filtered="data.filtered" />

      <Card :title="t('screens.planning.whereNumbersMovedFromAndTo')" :subtitle="t('screens.planning.theLargestMovesANumberThatChanged')">
        <template #actions>
          <div class="flex flex-wrap items-center gap-2">
            <SegmentedControl v-model="by" size="sm" :options="BY" :label="t('screens.planning.movesBetween')" />
            <Button v-if="canExport" size="sm" :pending="saving(movesTable)" :disabled="!ready" @click="exportCsv(movesTable)">{{ t('dashboard.cards.run.export') }}</Button>
          </div>
        </template>
        <div class="overflow-x-auto">
          <DataTable
            :label="t('screens.planning.whereNumbersMovedFromAndTo')"
            :rows="moves"
            :row-key="m => `${m.from}→${m.to}`"
            compact
          >
            <template #headers>
              <th scope="col" class="font-medium">{{ t('screens.users.from') }}</th>
              <th scope="col" class="font-medium">{{ t('screens.devices.to') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.changes') }}</th>
              <th scope="col" class="text-end font-medium"><span class="inline-flex items-center gap-1"><span>{{ t('screens.planning.ofWhichUpgrades') }}</span><HelpTip article="planning" :label="t('screens.planning.ofWhichUpgrades')" :text="t('screens.planning.toAModelWithALaterGSMA')" /></span></th>
            </template>
            <template #cells="{ row: m }">
              <td><bdi>{{ m.from }}</bdi></td>
              <td><bdi>{{ m.to }}</bdi></td>
              <td class="tabular text-end">{{ formatFull(m.changes) }}</td>
              <td class="tabular text-end">{{ formatFull(m.upgrades) }}</td>
            </template>
            <template #summary v-if="!moves.length">
              <td colspan="4" class="text-[var(--c-text-muted)]">{{ t('screens.planning.noChangeInTheWindow') }}</td>
            </template>
          </DataTable>
        </div>
      </Card>

      <Card
        :title="t('screens.planning.timeToAChangeByTheMonth')"
        :subtitle="t('screens.planning.kaplanMeierAHandsetStillHeldOr')"
      >
        <template v-if="canExport && !data.filtered" #actions>
          <Button size="sm" :pending="saving('cohorts')" :disabled="!ready" @click="exportCsv('cohorts')">{{ t('dashboard.cards.run.export') }}</Button>
        </template>
        <p v-if="data.filtered" class="py-4 text-xs text-[var(--c-text-secondary)]">
          {{ t('screens.planning.theCohortsAreTheWholeNetworkS') }}
        </p>
        <div v-else class="relative overflow-x-auto">
          <DataTable
            :label="t('screens.planning.timeToAChangeByTheMonth')"
            :rows="data.cohorts"
            :row-key="c => c.cohort"
            compact
          >
            <template #headers>
              <th scope="col" class="font-medium">{{ t('screens.planning.arrived') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.handsetsOnNumbers') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.changedWithin30Days') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.label90Days') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.label180Days') }}</th>
              <th scope="col" class="text-end font-medium"><span class="inline-flex items-center gap-1"><span>{{ t('screens.planning.upgradedWithin90Days') }}</span><HelpTip article="planning" :label="t('screens.planning.upgradedWithin90Days')" :text="t('screens.planning.otherChangesCensored')" /></span></th>
              <th scope="col" class="text-end font-medium">{{ t('screens.planning.medianDaysToAChange') }}</th>
            </template>
            <template #cells="{ row: c }">
              <td class="tabular">{{ c.cohort }}</td>
              <td class="tabular text-end">{{ formatFull(c.spells) }}</td>
              <td class="tabular text-end">{{ pct(c.changedBy30) }}</td>
              <td class="tabular text-end">{{ pct(c.changedBy90) }}</td>
              <td class="tabular text-end">{{ pct(c.changedBy180) }}</td>
              <td class="tabular text-end">{{ pct(c.upgradedBy90) }}</td>
              <td class="tabular text-end">{{ c.medianDays ?? '—' }}</td>
            </template>
            <template #summary v-if="!data.cohorts.length">
              <td colspan="7" class="text-[var(--c-text-muted)]">{{ t('screens.planning.noCohortYet') }}</td>
            </template>
          </DataTable>
          <p class="mt-2 text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.planning.meansNotYetObservableNobodyInThat') }}
            <template v-if="data.dump">{{ t('screens.planning.dumpSpells', { n: formatFull(data.dump.spells), changed: formatFull(data.dump.changed) }, data.dump.spells) }}</template>
          </p>
        </div>
      </Card>

      <div class="grid gap-3 lg:grid-cols-2">
        <Card
          v-for="block in [
            { title: t('phrases.currentAge'), rows: data.deviceAge, note: t('phrases.currentAgeNote'), table: 'device-age' as const },
            { title: t('phrases.allocAge'), rows: data.modelAge, note: t('phrases.allocAgeNote'), table: 'model-age' as const },
          ]"
          :key="block.title"
          :title="block.title"
          :subtitle="block.note"
          flush
        >
          <template v-if="canExport && block.rows.length" #actions>
            <Button size="sm" :pending="saving(block.table)" :disabled="!ready" @click="exportCsv(block.table)">{{ t('dashboard.cards.run.export') }}</Button>
          </template>
          <DataTable :label="block.title" :rows="block.rows" :row-key="r => r.key" compact>
            <template #cells="{ row: r }">
              <td>{{ serviceText(r.label) }}</td>
              <td class="tabular text-end">{{ formatFull(r.handsets) }}</td>
              <td class="tabular text-end text-[var(--c-text-muted)]">{{ formatPercent(r.sharePercent) }}</td>
            </template>
            <template #summary v-if="!block.rows.length">
              <td class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.overview.notAvailable') }}</td>
            </template>
          </DataTable>
        </Card>
      </div>

      <PlanningAgeNumbers :run="data.run" :filter="filter" :model-age="data.modelAge" :device-age="data.deviceAge" />
    </template>
    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
