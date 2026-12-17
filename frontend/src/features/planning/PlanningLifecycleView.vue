<script setup lang="ts">
import FilterResults from '@/design-system/FilterResults.vue'
import { serviceText } from '@/i18n/service'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { saveFile } from '@/api/client'
import { useLifecycle, useLifecycleExport, type LifecycleTable, type PlanningFilter } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull, formatPercent } from '@/lib/format'

const { t } = useI18n()

/**
 * N4 - handset lifecycle (docs/architecture/19-network-planning.md section 6).
 *
 * A change of handset is a successor within the windows the product owner set on 2026-10-27: the old
 * handset gone at most 7 days after the new one arrived, or at most 30 days before. Two handsets used
 * side by side are not a change, a dual-SIM handset's second IMEI is not a handset, and a spell still
 * running is followed only as far as the data goes - so the cohort shares are Kaplan-Meier estimates,
 * and a horizon nobody was followed to is shown as not yet observable, never as zero.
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

function pct(value: number | null) {
  return value === null ? '—' : formatPercent(value)
}
</script>

<template>
  <div class="flex flex-col gap-4" :class="{ 'opacity-60': lifecycle.isPlaceholderData?.value }">
    <FilterResults :count="data?.built ? data.changes : undefined" :pending="lifecycle.isPlaceholderData?.value" :revision="lifecycle.dataUpdatedAt?.value" />
    <p v-if="lifecycle.isError.value" class="text-sm text-[var(--c-danger-text)]" role="alert">{{ t('dashboard.cards.risk.overview.notAvailable') }}</p>
    <div v-else-if="data && !data.built" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-sm" role="status">
      <p class="font-medium">{{ t('screens.planning.notBuiltForThisDeliveryYet') }}</p>
      <p v-for="n in data.noData" :key="n.topic" class="mt-1 text-xs text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
    </div>
    <template v-else-if="data">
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
      </p>

      <div v-for="n in data.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
        <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
        <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
      </div>

      <Card :title="t('screens.planning.whereNumbersMovedFromAndTo')" :subtitle="t('screens.planning.theLargestMovesANumberThatChanged')">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl v-model="by" :options="BY" :label="t('screens.planning.movesBetween')" />
          <Button v-if="canExport" size="sm" variant="secondary" :pending="exporter.isPending.value" :disabled="!lifecycle.data.value || lifecycle.isPlaceholderData?.value || lifecycle.isError.value"
                  @click="exportCsv(by === 'vendor' ? 'vendor-moves' : 'model-moves')">{{ t('dashboard.cards.run.export') }}</Button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead class="bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
              <tr>
                <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.users.from') }}</th>
                <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.devices.to') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.changes') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium" :title="t('screens.planning.toAModelWithALaterGSMA')">{{ t('screens.planning.ofWhichUpgrades') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in moves" :key="`${m.from}→${m.to}`" class="border-t">
                <td class="px-3 py-1.5">{{ m.from }}</td>
                <td class="px-3 py-1.5">{{ m.to }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ formatFull(m.changes) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ formatFull(m.upgrades) }}</td>
              </tr>
              <tr v-if="!moves.length"><td colspan="4" class="px-3 py-3 text-[var(--c-text-muted)]">{{ t('screens.planning.noChangeInTheWindow') }}</td></tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        :title="t('screens.planning.timeToAChangeByTheMonth')"
        :subtitle="t('screens.planning.kaplanMeierAHandsetStillHeldOr')"
      >
        <p v-if="data.filtered" class="py-4 text-xs text-[var(--c-text-secondary)]">
          {{ t('screens.planning.theCohortsAreTheWholeNetworkS') }}
        </p>
        <div v-else-if="canExport" class="mb-2 flex justify-end">
          <Button size="sm" variant="secondary" :pending="exporter.isPending.value" :disabled="!lifecycle.data.value || lifecycle.isPlaceholderData?.value || lifecycle.isError.value" @click="exportCsv('cohorts')">{{ t('dashboard.cards.run.export') }}</Button>
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead class="bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
              <tr>
                <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.planning.arrived') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.handsetsOnNumbers') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.changedWithin30Days') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.label90Days') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.label180Days') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium" :title="t('screens.planning.otherChangesCensored')">{{ t('screens.planning.upgradedWithin90Days') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.planning.medianDaysToAChange') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in data.cohorts" :key="c.cohort" class="border-t">
                <td class="tabular px-3 py-1.5">{{ c.cohort }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ formatFull(c.spells) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ pct(c.changedBy30) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ pct(c.changedBy90) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ pct(c.changedBy180) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ pct(c.upgradedBy90) }}</td>
                <td class="tabular px-3 py-1.5 text-end">{{ c.medianDays ?? '—' }}</td>
              </tr>
              <tr v-if="!data.cohorts.length"><td colspan="7" class="px-3 py-3 text-[var(--c-text-muted)]">{{ t('screens.planning.noCohortYet') }}</td></tr>
            </tbody>
          </table>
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
          <div v-if="canExport && block.rows.length" class="flex justify-end px-4 pt-3">
            <Button size="sm" variant="secondary" :pending="exporter.isPending.value" :disabled="!lifecycle.data.value || lifecycle.isPlaceholderData?.value || lifecycle.isError.value" @click="exportCsv(block.table)">{{ t('dashboard.cards.run.export') }}</Button>
          </div>
          <table class="w-full text-xs">
            <tbody>
              <tr v-for="r in block.rows" :key="r.key" class="border-t first:border-t-0">
                <td class="px-4 py-1.5">{{ serviceText(r.label) }}</td>
                <td class="tabular px-4 py-1.5 text-end">{{ formatFull(r.handsets) }}</td>
                <td class="tabular px-4 py-1.5 text-end text-[var(--c-text-muted)]">{{ formatPercent(r.sharePercent) }}</td>
              </tr>
              <tr v-if="!block.rows.length"><td class="px-4 py-3 text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.overview.notAvailable') }}</td></tr>
            </tbody>
          </table>
        </Card>
      </div>
    </template>
    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
