<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { checkLabel } from '@/api/quality'
import { useReport, useReportFigures, type ReportCount } from '@/api/reports'
import { RULE_TITLES } from '@/api/risk'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import DayRuns from '@/design-system/DayRuns.vue'
import PaperPage from '@/design-system/PaperPage.vue'
import FactText from '@/features/dashboard/widgets/change/FactText.vue'
import { metricSpec, type KpiMetric } from '@/features/dashboard/widgets/overview/kpiMetrics'
import { bucketTrend } from '@/features/dashboard/widgets/overview/populationTrend'
import PopulationTrendChart from '@/features/dashboard/widgets/overview/PopulationTrendChart.vue'
import { ABILITY_NAME } from '@/features/devices/modelFilter'
import { bucketLabel } from '@/lib/buckets'
import { noteWords } from '@/lib/chart-notes'
import { formatConjunction, formatFull, formatMonth, formatPercent, formatSigned, formatSignedDecimal, formatSignedPercent } from '@/lib/format'
import ReportTable from './ReportTable.vue'

/** A month on two or three printed pages: the network, the phones, what people changed, risk, and the files behind it all. */
const { t } = useI18n()
const route = useRoute()
const month = computed(() => String(route.params['month']))
const one = useReport(month)
const r = computed(() => one.data.value)
const figures = useReportFigures()

const buckets = computed(() => bucketTrend(r.value?.days ?? [], 'day', marked.value))
/** A check that fails on most days would shade the whole chart, so it is only in the list below. */
const marked = computed(() => new Map((r.value?.flagged ?? []).flatMap((f) => (f.days.length > 7 ? [] : f.days.map((day): [string, string] => [day, checkLabel(f.check)])))))

const change = (c: ReportCount) => (c.before === null ? ['—', '—'] : [formatSigned(c.now - c.before), formatSignedPercent(((c.now - c.before) / c.before) * 100, 1)])
const counted = (list: ReportCount[], name: (code: string) => string) => list.map((c) => [name(c.name), formatFull(c.now), ...change(c)])
const head = (first: string) => [first, t('reports.atEnd'), t('reports.column.change'), t('reports.percent')]
const abilities = computed(() => (r.value?.abilities ?? []).map((a) => [
  ABILITY_NAME[a.name](), formatPercent(a.now, 1), a.before === null ? '—' : formatPercent(a.before, 1), a.before === null ? '—' : formatSignedDecimal(a.now - a.before, 1),
]))
const brands = computed(() => (r.value?.brands ?? []).map((b) => [b.brand, formatFull(b.left), b.left ? formatPercent((100 * b.stayed) / b.left, 1) : '—', formatSigned(b.net)]))
const risk = computed(() => (r.value?.risk ?? []).map((x) => [RULE_TITLES[x.rule] ?? x.rule, formatFull(x.listed), formatFull(x.fresh)]))
</script>

<template>
  <PaperPage :back="{ label: t('nav.reports'), to: '/reports' }" :title="t('reports.title', { month: formatMonth(`${month}-01`) })" :number="month" :ready="!!r">
    <template #actions>
      <Button :disabled="!r" :pending="figures.isPending.value" @click="figures.mutate(month)">{{ t('reports.figures') }}</Button>
    </template>
    <template #lead>
      <p v-if="r" class="mt-1 text-xs text-[var(--c-text-secondary)]">
        <I18nT keypath="reports.lead" scope="global">
          <template #days><DateText :value="r.from" :to="r.to" /></template>
          <template #day><DateText :value="r.writtenAt" /></template>
        </I18nT>
      </p>
    </template>

    <AsyncBoundary :is-loading="one.isPending.value" :is-error="one.isError.value" :error="one.error.value" min-height="20rem" @retry="one.refetch()">
      <template v-if="r">
        <p v-if="r.importedAgain.length" class="rounded-[var(--radius-md)] border p-3">
          <I18nT keypath="reports.importedAgain" scope="global" :plural="r.importedAgain.length"><template #days><DayRuns :days="r.importedAgain" /></template></I18nT>
        </p>
        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.short') }}</h2>
          <ul class="flex list-disc flex-col gap-1 ps-5 text-pretty">
            <li v-for="(f, i) in r.facts" :key="i"><FactText :fact="f" /></li>
          </ul>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.network') }}</h2>
          <ReportTable :label="t('reports.network')" :head="head(t('alerts.figure'))" :rows="counted(r.figures, (code) => metricSpec(code as KpiMetric).label)" />
          <PopulationTrendChart class="mt-2" :buckets="buckets" grain="day" chart="area" :flagged="marked" height="12rem" />
          <p class="text-xs text-[var(--c-text-secondary)]">{{ t('reports.chart') }}</p>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.makers') }}</h2>
          <ReportTable :label="t('reports.makers')" :head="head(t('reports.maker'))" :rows="counted(r.makers, bucketLabel)" />
          <ReportTable class="mt-2" :label="t('reports.models')" :head="head(t('reports.model'))" :rows="counted(r.models, bucketLabel)" />
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.abilities') }}</h2>
          <ReportTable :label="t('reports.abilities')" :head="[t('reports.ability'), t('reports.share'), t('reports.shareBefore'), t('reports.points')]" :rows="abilities" />
          <p class="text-pretty">
            {{ t(r.exposed.before !== null && r.exposed.now > r.exposed.before ? 'reports.exposedMore' : 'reports.exposedFewer', { n: formatFull(r.exposed.now), change: formatFull(Math.abs(r.exposed.now - (r.exposed.before ?? r.exposed.now))) }) }}
          </p>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.changes') }}</h2>
          <p class="text-pretty">{{ t('reports.changesText', { sims: formatFull(r.simChanges), handsets: formatFull(r.handsetChanges) }) }}</p>
          <ReportTable v-if="brands.length" :label="t('brands.title')" :head="[t('risk.columns.brand'), t('brands.column.changed'), t('brands.column.stayed'), t('charts.net')]" :rows="brands" />
        </section>

        <section v-if="r.risk || r.cases" class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.risk') }}</h2>
          <template v-if="r.risk">
            <p class="text-pretty">{{ t('reports.riskText') }}</p>
            <ReportTable :label="t('reports.risk')" :head="[t('reports.riskList'), t('reports.atEnd'), t('reports.fresh')]" :rows="risk" />
          </template>
          <p v-if="r.cases" class="text-pretty">
            {{ t('reports.cases', { opened: formatFull(r.cases.opened), confirmed: formatFull(r.cases.confirmed), dismissed: formatFull(r.cases.dismissed), open: formatFull(r.cases.open) }, r.cases.opened) }}
          </p>
        </section>

        <section v-if="r.flagged" class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.filesTitle') }}</h2>
          <p class="text-pretty">
            {{ t('reports.filesText', { n: formatFull(r.files), of: formatFull(r.expected) }) }}
            <I18nT v-if="r.missing.length" keypath="reports.missing" scope="global"><template #days><DayRuns :days="r.missing" /></template></I18nT>
          </p>
          <table v-if="r.flagged.length" :aria-label="t('reports.filesTitle')">
            <thead><tr><th scope="col">{{ t('reports.check') }}</th><th scope="col" class="text-end">{{ t('reports.days') }}</th><th scope="col">{{ t('reports.which') }}</th></tr></thead>
            <tbody>
              <tr v-for="f in r.flagged" :key="f.check">
                <th scope="row">{{ checkLabel(f.check) }}</th><td class="tabular text-end">{{ formatFull(f.days.length) }}</td><td><DayRuns :days="f.days" /></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section v-if="r.notes.length" class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('notes.title') }}</h2>
          <table :aria-label="t('notes.title')">
            <tbody>
              <tr v-for="note in r.notes" :key="note.id"><th scope="row" class="whitespace-nowrap"><DateText :value="note.day" /></th><td><bdi>{{ noteWords(note) }}</bdi></td></tr>
            </tbody>
          </table>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('reports.counted') }}</h2>
          <ul class="flex list-disc flex-col gap-1 ps-5 text-xs text-pretty">
            <li v-for="key in ['binding', 'estimates', 'noHandset', 'kept'] as const" :key="key">{{ t(`reports.countedText.${key}`) }}</li>
            <li v-if="r.leftOut.length">{{ t('reports.leftOut', { parts: formatConjunction(r.leftOut.map((part) => t(`reports.part.${part}`))) }) }}</li>
          </ul>
        </section>
      </template>
    </AsyncBoundary>
  </PaperPage>
</template>
