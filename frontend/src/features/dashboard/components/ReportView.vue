<script setup lang="ts">
import { countsBindings } from '../composables/countsBindings'
import { provideWarnings } from '../composables/cardWarnings'
import RiskNotice from '../widgets/risk/RiskNotice.vue'
import WidgetList from './WidgetList.vue'
/**
 * A dashboard as a report: what an image or a printout shows (ADR-016 §11).
 *
 * Drawn from the server's snapshot - data the server loaded and audited for this person - by the same
 * widget components the dashboard uses, in export mode, so nothing queries and nothing moves while it
 * is captured. No drag handles, menus or buttons: a report is read, not used.
 *
 * Every card says what its own data is as of. The header says when the export was prepared, never
 * that the whole dashboard is one atomic moment: its sources are refreshed at different times.
 */
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import type { DashboardSnapshot } from '@/api/dashboards'
import DateText from '@/design-system/DateText.vue'
import { formatFull, isolated, plainDay } from '@/lib/format'
import { EXPORT_PIXEL_RATIO, provideReportMode } from '@/lib/report-mode'
import { getWidget, isList } from '../registry'
import { effectiveLens, viewWords } from '../composables/lens'
import { readingOrder } from '../composables/layout'
import { typeSpec } from '../registry/contract'
import { cardTitle } from '../registry/words'
import type { DashboardDefinition, DashboardLens, WidgetInstance } from '../types/definition'
import { NAMED_BY_STATUS } from '../types/widget'
import WidgetErrorBoundary from './WidgetErrorBoundary.vue'

const props = defineProps<{
  name: string
  snapshot: DashboardSnapshot
  definition: DashboardDefinition
  urlLens: DashboardLens
  /** The widgets on this page of the report, in reading order. */
  widgetIds: string[]
  /** Show a widget that could not be prepared as a card saying why, rather than leave it out. */
  showUnavailable: boolean
  page?: { index: number; count: number }
  /**
   * What the report is drawn for. An image is 1200px wide with a margin; a printout is the width of an A4
   * landscape page inside its 12mm margins (273mm, 1031px), less a little, so the charts are drawn at the
   * size they print - a canvas does not redraw when the browser lays the page out for paper.
   */
  variant?: 'image' | 'print'
}>()

const { t } = useI18n()

// Every chart below draws for a copy: every day it was given, no zoom, the canvas at the capture's ratio.
provideReportMode({ pixelRatio: EXPORT_PIXEL_RATIO })

const byId = computed(() => new Map(props.snapshot.widgets.map((w) => [w.id, w])))

const items = computed(() =>
  readingOrder(props.definition.widgets.filter((w) => props.widgetIds.includes(w.id)))
    .map((widget) => ({ widget, data: byId.value.get(widget.id) ?? null }))
    .filter((i) => i.data && (i.data.status === 'ok' || props.showUnavailable)),
)

function lensOf(widget: WidgetInstance): DashboardLens {
  const spec = typeSpec(widget.type)
  return spec ? effectiveLens(spec, props.definition.defaults, props.urlLens, widget.overrides ?? {}) : {}
}

const showBinding = computed(() => items.value.some(({ widget, data }) =>
  data?.status === 'ok' && countsBindings(widget, props.definition.defaults, props.urlLens),
))

const view = computed(() => viewWords({ ...props.definition.defaults, ...props.urlLens }).join(' · '))

/** What a card's data is as of, in the source's own terms: a day is written in the person's calendars, words as they are. */
function asOf(text: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? plainDay(text) : text
}

/**
 * Only a plot needs a definite height. Tables and figures must grow to
 * include every visible row and any wrapping notes at the paper width.
 */
function height(widget: WidgetInstance) {
  if (isList(widget) || getWidget(widget.type)?.growth !== 'chart') return undefined
  return `${Math.max(3, widget.layout.h) * 40}px`
}
const warnings = provideWarnings()
</script>

<template>
  <article
    class="report-view flex flex-col gap-4 bg-[var(--c-surface)] text-[var(--c-text)]"
    :class="variant === 'print' ? 'w-[1024px] p-0' : 'w-[1200px] p-8'"
  >
    <header class="flex flex-col gap-1 border-b pb-3">
      <h1 class="text-xl font-semibold tracking-tight"><bdi>{{ name }}</bdi></h1>
      <p class="text-xs text-[var(--c-text-secondary)]">
        <I18nT :keypath="page && page.count > 1 ? 'dashboard.report.preparedPage' : 'dashboard.report.prepared'" scope="global">
          <template #when><DateText :value="snapshot.preparedAt" as="datetime" /></template>
          <template #page>{{ formatFull(page?.index ?? 1) }}</template>
          <template #pages>{{ formatFull(page?.count ?? 1) }}</template>
        </I18nT>
        {{ t('dashboard.report.asOfNote') }}
      </p>
      <p class="text-xs text-[var(--c-text-secondary)]">{{ view }}</p>
      <p v-if="showBinding" class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.report.binding') }}</p>
    </header>
    <RiskNotice v-for="[key, status] in warnings" :key="key" :status="status" summary />

    <div class="grid grid-cols-12 gap-4">
      <section
        v-for="{ widget, data } in items"
        :key="widget.id"
        class="report-card flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-lg)] border"
        :style="{ gridColumn: `span ${widget.layout.w} / span ${widget.layout.w}` }"
        :data-widget-id="widget.id"
      >
        <header class="border-b px-4 py-2">
          <h2 class="text-sm font-semibold"><bdi>{{ cardTitle(widget) }}</bdi></h2>
          <p v-if="widget.subtitle" class="text-xs text-[var(--c-text-muted)]"><bdi>{{ widget.subtitle }}</bdi></p>
          <p v-if="data!.asOf || data!.notes.length" class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
            <template v-if="data!.asOf">{{ t('dashboard.report.asOf', { when: isolated(asOf(data!.asOf)) }) }}</template>
            <template v-for="note in data!.notes" :key="note">{{ ' ' }}<bdi>{{ note }}</bdi></template>
          </p>
        </header>
        <!--
          The grid's height is kept, not overridden: as min-h-0 flex-1 the body's basis was 0, its height was
          ignored, and a chart drawn at height 100% of nothing was 100px of axis (2026-11-09). It grows past
          that height when its content needs more (fitReport), and fills a row a taller neighbour stretched.
        -->
        <div class="flex-[1_0_auto] px-4 py-3" :style="{ height: height(widget) }" data-report-body>
          <p v-if="data!.status !== 'ok'" class="text-sm text-[var(--c-text-secondary)]">
            <bdi v-if="data!.reason && !NAMED_BY_STATUS.has(data!.status)">{{ data!.reason }}</bdi>
            <template v-else>{{ t(`dashboard.report.status.${data!.status}`) }}</template>
          </p>
          <WidgetErrorBoundary v-else-if="getWidget(widget.type)">
            <component :is="isList(widget) ? WidgetList : 'div'"
              v-bind="isList(widget) ? { widgetId: widget.id, report: true, overview: widget.type === 'risk.overview' } : { class: 'h-full' }"
            >
              <component
                :is="getWidget(widget.type)!.component"
                :instance="widget"
                :lens="lensOf(widget)"
                mode="export"
                :snapshot="data"
                :active="true"
              />
            </component>
          </WidgetErrorBoundary>
        </div>
      </section>
    </div>
  </article>
</template>

<style>
/*
  A report's colours are its data: a bar, a share, a legend swatch is a background. Browsers leave
  backgrounds out of a printout unless the person ticks "Background graphics", which hid every bar of the
  report (2026-11-09); this keeps them.
*/
.report-view {
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

/*
  Nothing in a report can be hovered, so a name cut short with an ellipsis could never be read whole: it
  wraps instead. A chart is kept tall enough to read whatever its card's footnotes take, and its card
  grows instead (fitReport).
*/
.report-view .report-list td,
.report-view .report-list th {
  white-space: normal;
  overflow-wrap: anywhere;
}

.report-view .truncate,
.report-view .truncate-name {
  overflow: visible;
  white-space: normal;
  text-overflow: clip;
  overflow-wrap: anywhere;
}

.report-view [_echarts_instance_] {
  min-height: 10rem;
}

/*
  Printing: only the report, on white, each card whole on one page where it fits. Unscoped on
  purpose - it has to reach <body>'s other children. Scoped to the print medium, so the screen is
  untouched.
*/
@media print {
  body > *:not(.print-host) {
    display: none !important;
  }
  /* Paper is white: with background graphics on, the app's canvas grey printed under the last card. */
  html,
  body {
    background: white !important;
  }
  .print-host {
    position: static !important;
    inset: auto !important;
    opacity: 1 !important;
  }
  /*
    The report keeps the width it was drawn at (the print variant, 1024px): stretched to the page, its
    canvases - drawn before printing, and never redrawn for paper - were cut at the card's right edge.
  */
  .report-card {
    break-inside: avoid;
  }
  @page {
    size: A4 landscape;
    margin: 12mm;
  }
}
</style>
