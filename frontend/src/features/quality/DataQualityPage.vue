<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CHECK_LABELS, type FeedQualityDay, MEASURE_LABELS, type QualitySignal, useFeedQuality, useQualitySignals } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import BarChart from '@/design-system/BarChart.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import KpiCard from '@/design-system/KpiCard.vue'
import { formatDateTimeBoth, formatFull, formatPercent } from '@/lib/format'
import HelpTip from '@/design-system/HelpTip.vue'
import Button from '@/design-system/Button.vue'
import Sparkline from '@/design-system/Sparkline.vue'
import type { CaseOrigin } from '@/api/cases'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseMark from '@/features/cases/CaseMark.vue'
import OpenCaseDialog from '@/features/cases/OpenCaseDialog.vue'
import { statusText } from '@/features/cases/words'
import { formatDateBoth } from '@/lib/format'
import FileMeasuresCard from './FileMeasuresCard.vue'

const { t, te } = useI18n()

/**
 * Data quality: facts about the feed and its identifiers, over all of the data.
 *
 * Two sources. The categories are counted with each measures run (analytics migration 026): current
 * state for identifier faults, the binding history for sequences and how long the feed held a binding.
 * The day-by-day judgement is each file against the ordinary days (/quality/days). Neither is risk:
 * nothing on this page says anything about a subscriber.
 */
const signals = useQualitySignals()
const days = useFeedQuality()

const data = computed(() => {
  const report = signals.data.value
  if (!report) return null
  const categories = report.categories.map((c) => {
    const key = 'qualityCategories.' + c.code
    return te(key + '.label') ? { ...c, label: t(key + '.label'), meaning: t(key + '.meaning') } : c
  })
  return { ...report, categories }
})
const base = (code: string) => data.value?.bases.find((b) => b.code === code) ?? null
const group = (g: QualitySignal['group']) => data.value?.categories.filter((c) => c.group === g) ?? []

const periodCodes = [
  'period_same_day',
  'period_1_day',
  'period_2_7_days',
  'period_8_30_days',
  'period_31_90_days',
  'period_over_90_days',
]
const periodLabels: Record<string, string> = {
  get period_same_day() { return t('screens.quality.sameDay') },
  get period_1_day() { return t('screens.quality.label1Day') },
  get period_2_7_days() { return t('screens.quality.label27Days') },
  get period_8_30_days() { return t('screens.quality.label830Days') },
  get period_31_90_days() { return t('screens.quality.label3190Days') },
  get period_over_90_days() { return t('screens.quality.over90Days') },
}
const periods = computed(() => {
  const rows = periodCodes.map((code) => data.value?.categories.find((c) => c.code === code)).filter((c) => !!c)
  const total = rows.reduce((sum, c) => sum + c.periods, 0)
  return {
    total,
    chart: rows.map((c) => ({
      key: periodLabels[c.code] ?? c.label,
      count: c.periods,
      percent: total ? (c.periods / total) * 100 : 0,
    })),
    shortShare: total
      ? (rows.filter((c) => c.code === 'period_same_day' || c.code === 'period_1_day').reduce((s, c) => s + c.periods, 0) / total) * 100
      : null,
  }
})
const lifetimeOthers = computed(() => group('lifetimes').filter((c) => !periodCodes.includes(c.code)))

const flagged = computed(() => [...(days.data.value?.days ?? [])].filter((d) => d.flagged).reverse())
const measured = computed(() => days.data.value?.days.length ?? 0)

// A fault gets a case: who asked about it, when, and what came of it (IM-20).
const { can } = useAuth()
const origin = ref<CaseOrigin | null>(null)
const problemsOf = (d: FeedQualityDay) => [
  ...d.findings.filter((f) => f.flagged).map((f) => ({ code: f.check as string, label: CHECK_LABELS[f.check], value: formatPercent(f.rate * 100, 2), usual: f.referenceMedian === null ? '—' : formatPercent(f.referenceMedian * 100, 2), case: f.case })),
  ...(d.unusual ?? []).map((f) => ({ code: f.measure as string, label: MEASURE_LABELS[f.measure], value: formatFull(f.value), usual: formatFull(f.usual), case: f.case })),
]

const percentOf = (part: number) => formatPercent(part * 100, part < 0.001 ? 3 : 2)
function trendText(c: QualitySignal): string {
  const [first, last] = [c.trend![0]!, c.trend!.at(-1)!]
  return t('qualityTrend.text', { first: percentOf(first.share), from: formatDateBoth(first.asOf), last: percentOf(last.share), to: formatDateBoth(last.asOf) })
}
const trends = computed(() => data.value?.categories.some((c) => (c.trend?.length ?? 0) > 1) ?? false)
const since = computed(() => data.value?.categories.find((c) => c.trend?.length)?.trend?.[0]?.asOf ?? null)

function share(c: QualitySignal): string {
  return c.share === null ? '—' : formatPercent(c.share * 100, c.share < 0.001 ? 3 : 2)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('nav.quality')" article="quality" :help="t('screens.quality.factsAboutTheFeedAndItsIdentifiers')" fresh />
    <p
      v-if="data?.available"
      class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-[var(--c-text-secondary)]"
    >
      <span>
<I18nT keypath="screens.quality.referenceDay" scope="global">
  <template #day><DateText :value="data.asOf" /></template>
  <template #when><DateText :value="data.publishedAt" as="relative" /></template>
</I18nT>
</span>
      <HelpTip article="quality"
        :label="t('screens.quality.whichRun')"
        :text="t('screens.quality.measuresRunPublished', { v0: data.runId, v1: formatDateTimeBoth(data.publishedAt) })"
      />
    </p>

    <!-- Loaded, this block is 1,320 px at every desk width: most of it is held while it loads, so "Day by day" does not
         jump a screen down when it arrives (R43). -->
    <AsyncBoundary
      :is-loading="signals.isPending.value"
      :is-error="signals.isError.value"
      :error="signals.error.value"
      :min-height="signals.isPending.value ? '80rem' : '10rem'"
      @retry="signals.refetch()"
    >
      <Notice v-if="data && !data.available">
        {{ data.reason }}
      </Notice>

      <template v-else-if="data">
        <div class="grid gap-3 sm:grid-cols-3">
          <KpiCard
            article="quality"
            :label="t('screens.quality.bindingsInCurrentState')"
            :value="base('all')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Every binding current state knows, held or removed. Identifier faults are shares of this."
          />
          <KpiCard
            article="quality"
            :label="t('screens.quality.bindingsHeldNow')"
            :value="base('active')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Bindings whose last event is an add, or that came from the initial dump and were never removed."
          />
          <KpiCard
            article="quality"
            :label="t('screens.quality.bindingsInTheHistory')"
            :value="base('history_all')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Bindings a daily file has mentioned since 2026-01-26. Sequences and period lengths are shares of this."
          />
        </div>

        <Card :title="t('dashboard.widget.options.identifiers')" :subtitle="t('screens.quality.currentStateBindingsWhoseIdentifiersAreMissing')">
          <div class="overflow-x-auto">
            <DataTable
              :label="t('dashboard.widget.options.identifiers')"
              :rows="group('identifiers')"
              :row-key="c => c.code"
              compact
              two-lines
            >
              <template #headers>
                <th scope="col" class="font-medium">{{ t('dashboard.cards.enrichment.column.category') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.lens.units.bindings') }}</th>
                <th scope="col" class="font-medium">{{ t('screens.quality.shareOfAllBindings') }}</th>
                <th v-if="trends" scope="col" class="font-medium">{{ t('qualityTrend.column') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.widget.options.numbers') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.signals.column.sims') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.signals.column.imeis') }}</th>
              </template>
              <template #cells="{ row: c }">
                <th scope="row" class="text-start font-normal">
                  <span class="font-medium text-[var(--c-text-primary)]">{{ c.label }}</span>
                  <span class="block max-w-md text-2xs text-[var(--c-text-muted)]">{{ c.meaning }}</span>
                </th>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.bindings) }}</td>
                <td>
                  <span class="flex items-center gap-2">
                    <span class="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--c-surface-sunken)]" aria-hidden="true">
                      <span class="block h-full rounded-full bg-[var(--c-accent)]" :style="{ width: `${Math.min(100, (c.share ?? 0) * 100)}%` }" />
                    </span>
                    <span class="tabular whitespace-nowrap">{{ share(c) }}</span>
                  </span>
                </td>
                <td v-if="trends"><Sparkline v-if="c.trend" :values="c.trend.map((p) => p.share)" :label="trendText(c)" /></td>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.numbers) }}</td>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.sims) }}</td>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.imeis) }}</td>
              </template>
            </DataTable>
          </div>
          <p class="mt-2 text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.quality.aBindingCanBeInMoreThan') }}
            <I18nT v-if="trends" keypath="qualityTrend.since" scope="global"><template #day><DateText :value="since" /></template></I18nT>
          </p>
        </Card>

        <!-- Stacked: two short rows of sequences beside the period chart left a 127px blank card (1920px). -->
        <div class="flex flex-col gap-5">
          <Card :title="t('dashboard.widget.options.sequences')" :subtitle="t('screens.quality.eventsTheFeedSOwnHistoryContradicts')">
            <DataTable
              :label="t('dashboard.widget.options.sequences')"
              :rows="group('sequences')"
              :row-key="c => c.code"
              compact
              two-lines
            >
              <template #headers>
                <th scope="col" class="font-medium">{{ t('dashboard.cards.enrichment.column.category') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.lens.units.bindings') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('screens.quality.times') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('screens.quality.shareOfHistory') }}</th>
                <th v-if="trends" scope="col" class="font-medium">{{ t('qualityTrend.column') }}</th>
              </template>
              <template #cells="{ row: c }">
                <th scope="row" class="text-start font-normal">
                  <span class="font-medium text-[var(--c-text-primary)]">{{ c.label }}</span>
                  <span class="block text-2xs text-[var(--c-text-muted)]">{{ c.meaning }}</span>
                </th>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.bindings) }}</td>
                <td class="tabular text-end whitespace-nowrap">{{ formatFull(c.periods) }}</td>
                <td class="tabular text-end whitespace-nowrap">{{ share(c) }}</td>
                <td v-if="trends"><Sparkline v-if="c.trend" :values="c.trend.map((p) => p.share)" :label="trendText(c)" /></td>
              </template>
            </DataTable>
            <p class="mt-2 text-2xs text-[var(--c-text-muted)]">
              {{ t('screens.quality.theFoldAppliesTheseAsTheFeed') }}
            </p>
          </Card>

          <Card :title="t('dashboard.cards.signals.groups.lifetimes')" :subtitle="t('screens.quality.addToRemovePeriodsByLength')">
            <BarChart :data="periods.chart" :horizontal="false" height="14rem" :unit="t('screens.quality.periods')" />
            <p v-if="periods.shortShare !== null" class="mt-2 text-2xs text-[var(--c-text-muted)]">
              {{ t('screens.quality.shortPeriods', { share: formatPercent(periods.shortShare, 0), total: formatFull(periods.total) }, periods.total) }}
            </p>
            <dl class="mt-3 grid gap-2 border-t pt-3 text-xs sm:grid-cols-2">
              <div v-for="c in lifetimeOthers" :key="c.code">
                <dt class="flex items-center gap-1 text-[var(--c-text-secondary)]"><span>{{ c.label }}</span><HelpTip article="quality" :label="c.label" :text="c.meaning" /></dt>
                <dd class="tabular font-medium">
                  {{ formatFull(c.bindings) }}
                  <span class="font-normal text-[var(--c-text-muted)]">· {{ t(c.base === 'active' ? 'screens.quality.heldShare' : 'screens.quality.historyShare', { share: share(c) }) }}</span>
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </template>
    </AsyncBoundary>

    <FileMeasuresCard />

    <Card :title="t('screens.quality.dayByDay')" :subtitle="t('screens.quality.eachDailyFileJudgedAgainstTheOrdinary')">
      <AsyncBoundary
        :is-loading="days.isPending.value"
        :is-error="days.isError.value"
        :error="days.error.value"
        min-height="6rem"
        gap="md"
        @retry="days.refetch()"
      >
        <p class="text-xs text-[var(--c-text-secondary)]">
          <I18nT keypath="screens.quality.unusualDays" scope="global" :plural="flagged.length">
            <template #n>{{ formatFull(flagged.length) }}</template>
            <template #total>{{ formatFull(measured) }}</template>
            <template #multiplier>{{ days.data.value ? formatFull(days.data.value.reference.multiplier) : '' }}</template>
            <template #period><DateText :value="days.data.value?.reference.from" :to="days.data.value?.reference.to" /></template>
          </I18nT>
        </p>
        <div v-if="flagged.length" class="max-h-96 overflow-auto">
          <DataTable :label="t('screens.quality.dayByDay')" :rows="flagged" :row-key="d => d.date" compact two-lines>
            <template #headers>
              <th scope="col" class="font-medium">{{ t('dashboard.widget.options.day') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('dashboard.widget.options.rows') }}</th>
              <th scope="col" class="font-medium">{{ t('dashboard.cards.flaggedDays.outOfLine') }}</th>
              <th v-if="can(Permission.CaseView)" scope="col" class="font-medium">{{ t('qualityTrend.case') }}</th>
            </template>
            <template #cells="{ row: d }">
              <td class="tabular whitespace-nowrap"><DateText :value="d.date" /></td>
              <td class="tabular text-end whitespace-nowrap">{{ formatFull(d.rows) }}</td>
              <td>
                <span v-for="p in problemsOf(d)" :key="p.code" class="block min-h-[1.5rem]">
                  {{ p.label }}:
                  <span class="tabular font-medium">{{ p.value }}</span>
                  <span class="text-[var(--c-text-muted)]">{{ ' ' }}{{ t('screens.quality.ordinaryRate', { rate: p.usual }) }}</span>
                </span>
              </td>
              <td v-if="can(Permission.CaseView)">
                <span v-for="p in problemsOf(d)" :key="p.code" class="flex min-h-[1.5rem] items-center gap-2 text-xs">
                  <template v-if="p.case"><CaseMark :mark="p.case" /><span class="text-[var(--c-text-secondary)]">{{ statusText(p.case.status, p.case.outcome) }}</span></template>
                  <Button v-else-if="can(Permission.CaseWork)" variant="link" size="sm" class="px-0!" @click="origin = { source: 'quality', check: p.code, day: d.date }">{{ t('cases.open.short') }}</Button>
                </span>
              </td>
            </template>
          </DataTable>
        </div>
        <p class="text-2xs text-[var(--c-text-muted)]">
          <I18nT keypath="screens.quality.sourceFiles" scope="global">
            <template #link><RouterLink to="/imports" class="text-[var(--c-accent)] hover:underline">{{ t('pages.importCenter') }}</RouterLink></template>
          </I18nT>
        </p>
      </AsyncBoundary>
    </Card>
    <OpenCaseDialog :origin="origin" :subjects="[]" @close="origin = null" />
  </div>
</template>
