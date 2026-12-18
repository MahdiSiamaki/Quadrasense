<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { CHECK_LABELS, type QualitySignal, useFeedQuality, useQualitySignals } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import BarChart from '@/design-system/BarChart.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import KpiCard from '@/design-system/KpiCard.vue'
import { formatDateTimeBoth, formatFull, formatPercent } from '@/lib/format'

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

function share(c: QualitySignal): string {
  return c.share === null ? '—' : formatPercent(c.share * 100, c.share < 0.001 ? 3 : 2)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.quality') }}</h1>
        <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.quality.factsAboutTheFeedAndItsIdentifiers') }}
        </p>
      </div>
      <p
        v-if="data?.available"
        class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-[var(--c-text-secondary)]"
        :title="t('screens.quality.measuresRunPublished', { v0: data.runId, v1: formatDateTimeBoth(data.publishedAt) })"
      >
        <span>
  <I18nT keypath="screens.quality.referenceDay" scope="global">
    <template #day><DateText :value="data.asOf" /></template>
    <template #when><DateText :value="data.publishedAt" as="relative" /></template>
  </I18nT>
</span>
      </p>
    </header>

    <AsyncBoundary
      :is-loading="signals.isPending.value"
      :is-error="signals.isError.value"
      :error="signals.error.value"
      min-height="10rem"
      @retry="signals.refetch()"
    >
      <p
        v-if="data && !data.available"
        class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-sm text-[var(--c-text-secondary)]"
        role="status"
      >
        {{ data.reason }}
      </p>

      <template v-else-if="data">
        <div class="grid gap-3 sm:grid-cols-3">
          <KpiCard
            :label="t('screens.quality.bindingsInCurrentState')"
            :value="base('all')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Every binding current state knows, held or removed. Identifier faults are shares of this."
          />
          <KpiCard
            :label="t('screens.quality.bindingsHeldNow')"
            :value="base('active')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Bindings whose last event is an add, or that came from the initial dump and were never removed."
          />
          <KpiCard
            :label="t('screens.quality.bindingsInTheHistory')"
            :value="base('history_all')?.bindings"
            identifier="MSISDN · IMSI · IMEI"
            definition="Bindings a daily file has mentioned since 2026-01-26. Sequences and period lengths are shares of this."
          />
        </div>

        <Card :title="t('dashboard.widget.options.identifiers')" :subtitle="t('screens.quality.currentStateBindingsWhoseIdentifiersAreMissing')">
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead class="text-start text-2xs text-[var(--c-text-muted)]">
                <tr>
                  <th scope="col" class="py-2 pe-3 font-medium">{{ t('dashboard.cards.enrichment.column.category') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.lens.units.bindings') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.quality.shareOfAllBindings') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.widget.options.numbers') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.cards.signals.column.sims') }}</th>
                  <th scope="col" class="py-2 ps-3 text-end font-medium">{{ t('dashboard.cards.signals.column.imeis') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in group('identifiers')" :key="c.code" class="border-t align-top">
                  <th scope="row" class="py-2 pe-3 text-start font-normal">
                    <span class="font-medium text-[var(--c-text-primary)]">{{ c.label }}</span>
                    <span class="block max-w-md text-2xs text-[var(--c-text-muted)]">{{ c.meaning }}</span>
                  </th>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(c.bindings) }}</td>
                  <td class="px-3 py-2">
                    <span class="flex items-center gap-2">
                      <span class="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--c-surface-sunken)]" aria-hidden="true">
                        <span class="block h-full rounded-full bg-[var(--c-accent)]" :style="{ width: `${Math.min(100, (c.share ?? 0) * 100)}%` }" />
                      </span>
                      <span class="tabular">{{ share(c) }}</span>
                    </span>
                  </td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(c.numbers) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(c.sims) }}</td>
                  <td class="tabular py-2 ps-3 text-end">{{ formatFull(c.imeis) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-2 text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.quality.aBindingCanBeInMoreThan') }}
          </p>
        </Card>

        <!-- Stacked: two short rows of sequences beside the period chart left a 127px blank card (1920px). -->
        <div class="flex flex-col gap-5">
          <Card :title="t('dashboard.widget.options.sequences')" :subtitle="t('screens.quality.eventsTheFeedSOwnHistoryContradicts')">
            <table class="w-full text-xs">
              <thead class="text-start text-2xs text-[var(--c-text-muted)]">
                <tr>
                  <th scope="col" class="py-2 pe-3 font-medium">{{ t('dashboard.cards.enrichment.column.category') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.lens.units.bindings') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.quality.times') }}</th>
                  <th scope="col" class="py-2 ps-3 text-end font-medium">{{ t('screens.quality.shareOfHistory') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in group('sequences')" :key="c.code" class="border-t align-top">
                  <th scope="row" class="py-2 pe-3 text-start font-normal">
                    <span class="font-medium text-[var(--c-text-primary)]">{{ c.label }}</span>
                    <span class="block text-2xs text-[var(--c-text-muted)]">{{ c.meaning }}</span>
                  </th>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(c.bindings) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(c.periods) }}</td>
                  <td class="tabular py-2 ps-3 text-end">{{ share(c) }}</td>
                </tr>
              </tbody>
            </table>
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
                <dt class="text-[var(--c-text-secondary)]" :title="c.meaning">{{ c.label }}</dt>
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
          <table class="w-full text-xs">
            <thead class="sticky top-0 bg-[var(--c-surface)] text-start text-2xs text-[var(--c-text-muted)]">
              <tr>
                <th scope="col" class="py-2 pe-3 font-medium">{{ t('dashboard.widget.options.day') }}</th>
                <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.widget.options.rows') }}</th>
                <th scope="col" class="py-2 ps-3 font-medium">{{ t('dashboard.cards.flaggedDays.outOfLine') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in flagged" :key="d.date" class="border-t align-top">
                <td class="tabular py-2 pe-3 whitespace-nowrap"><DateText :value="d.date" /></td>
                <td class="tabular px-3 py-2 text-end">{{ formatFull(d.rows) }}</td>
                <td class="py-2 ps-3">
                  <span v-for="f in d.findings.filter((x) => x.flagged)" :key="f.check" class="block">
                    {{ CHECK_LABELS[f.check] }}:
                    <span class="tabular font-medium">{{ formatPercent(f.rate * 100, 2) }}</span>
                    <span class="text-[var(--c-text-muted)]">
  {{ t('screens.quality.ordinaryRate', { rate: f.referenceMedian === null ? '—' : formatPercent(f.referenceMedian * 100, 2) }) }}
</span
                    >
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="text-2xs text-[var(--c-text-muted)]">
          <I18nT keypath="screens.quality.sourceFiles" scope="global">
            <template #link><RouterLink to="/imports" class="text-[var(--c-accent)] hover:underline">{{ t('pages.importCenter') }}</RouterLink></template>
          </I18nT>
        </p>
      </AsyncBoundary>
    </Card>
  </div>
</template>
