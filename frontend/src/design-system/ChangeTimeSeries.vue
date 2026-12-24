<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  MarkLineComponent,
  MarkAreaComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { axisDay, formatCompact, formatFull, formatSigned, plainDay } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { edgeDateLabels } from '@/lib/chart-axis'
import { legendPlace } from '@/lib/chart-legend'
import { chartColor, withAlpha } from '@/lib/chart-colors'
import { fillCalendar, isMissing } from '@/lib/calendar'
import { noteMarks, notesAt, notesByDay, noteTooltip } from '@/lib/chart-notes'
import { feedQualityMarkArea, feedQualityTooltip } from '@/lib/feed-quality-bands'
import type { DailyChange } from '@/api/dashboard'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { leaveWheelToPage } from '@/lib/chart-zoom'

echarts.use([
  BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent,
  DataZoomComponent, MarkLineComponent, MarkAreaComponent, CanvasRenderer,
])

/** Daily file labels only. Removals face down. Net and ineffective counts stand outside the stack. */
const props = withDefaults(
  defineProps<{
    data: DailyChange[]
    height?: string
    /** Missing days are drawn as gaps, not interpolated. */
    missingDates?: string[]
    /** Days the feed itself looked wrong, date to reason: shaded, and said in the tooltip. */
    flagged?: ReadonlyMap<string, string>
    series?: Array<'added' | 'removed' | 'net' | 'ineffective'>
    chart?: 'bar' | 'line'
    /** Where the zoom window opens, in percent of the days drawn; 66 opens on the most recent third. */
    zoomStart?: number
  }>(),
  {
    height: '20rem',
    missingDates: () => [],
    flagged: () => new Map<string, string>(),
    series: () => ['added', 'removed', 'net', 'ineffective'],
    chart: 'bar',
    zoomStart: 66,
  },
)

const { t } = useI18n()

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export: every day drawn, no zoom, the canvas at the export's pixel ratio (lib/report-mode).
const report = useReportMode()

/*
  Tokens are oklch, and ECharts needs a colour it can compute with, not only paint. Reading the
  custom property directly returned oklch, which drew correctly and then made the hovered bar
  disappear - zrender cannot parse it, so the hover fill resolved to undefined. See chart-colors.
*/
const cssVar = chartColor

function render() {
  if (!chart.value) return

  const text = cssVar('--c-text-secondary')
  const muted = cssVar('--c-text-muted')
  const border = cssVar('--c-border')
  const added = cssVar('--viz-3')
  const removed = cssVar('--viz-6')

  // Every calendar day, not only the delivered ones: a day with no delivery gets a slot and no
  // value, so the bars leave a hole and the line breaks instead of joining across it.
  const days = fillCalendar(props.data)
  const dates = days.map((d) => d.date)
  const noted = notesAt((day) => (!report && dates.includes(day) ? day : null))
  const value = (pick: (row: DailyChange) => number | null) =>
    days.map((d) => (isMissing(d) ? null : pick(d)))

  const chosen = new Set(props.series)
  const asBars = props.chart === 'bar'

  // The day's flow. Bars stack around zero (adds up, removes down); net, when asked for, stands
  // beside that stack rather than in it, because it is the stack's imbalance, not a third part.
  function flowSeries(name: string, data: Array<number | null>, color: string, stacked: boolean) {
    return asBars
      ? { name, type: 'bar', ...(stacked ? { stack: 'flow' } : {}), data, itemStyle: { color }, barMaxWidth: 14 }
      : { name, type: 'line', data, itemStyle: { color }, lineStyle: { width: 2 }, symbol: 'none' }
  }

  const series: Array<Record<string, unknown>> = []
  if (chosen.has('added')) series.push(flowSeries(t('charts.added'), value((d) => d.added), added, true))
  // Negative so the two directions separate around zero and the net reads as the
  // visible imbalance.
  if (chosen.has('removed')) series.push(flowSeries(t('charts.removed'), value((d) => -d.removed), removed, true))
  if (chosen.has('net')) series.push(flowSeries(t('charts.net'), value((d) => d.net), cssVar('--viz-2'), false))
  if (chosen.has('ineffective')) {
    series.push(flowSeries(t('charts.ineffective'), value((d) => d.ineffective ?? null), cssVar('--viz-1'), false))
  }
  // The flagged-day bands ride on whichever series is drawn first.
  if (series[0]) series[0]['markArea'] = feedQualityMarkArea(dates, props.flagged)

  const flowAxis = {
    type: 'value',
    name: t('charts.axis.dailyChange'),
    nameTextStyle: { color: muted, fontSize: 10, align: 'left' },
    axisLabel: {
      color: muted,
      fontSize: 10,
      // Removes are drawn below zero but are not negative quantities, so the axis reads them as
      // magnitudes - unless net is drawn, which really can be negative.
      formatter: chosen.has('net') ? (v: number) => formatCompact(v) : (v: number) => formatCompact(Math.abs(v)),
    },
    splitLine: { lineStyle: { color: border, type: 'dashed' } },
  }
  const yAxis = [flowAxis]

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: {
        ...legendPlace(series),
        textStyle: { color: text, fontSize: 11 },
        itemWidth: 10,
        itemHeight: 10,
      },
      // The axis titles are drawn above the plot, in the same corners as the legend. At top 30 the
      // title on the legend's side sat on top of its last entry; 52 gives each its own row.
      grid: { left: 8, right: 8, top: 52, bottom: report ? 24 : 46 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: cssVar('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: cssVar('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const row = days[params[0]?.dataIndex ?? 0]
          if (!row) return ''
          const notes = noteTooltip(noted.get(row.date))
          if (isMissing(row)) return `<strong>${plainDay(row.date)}</strong><br/>${t('charts.notDelivered')}${notes}`
          return [
            `<strong>${plainDay(row.date)}</strong>`,
            `${t('charts.tooltip.added')} &nbsp; ${formatFull(row.added)}`,
            `${t('charts.tooltip.removed')} &nbsp; ${formatFull(row.removed)}`,
            `${t('charts.tooltip.net')} &nbsp; <strong>${formatSigned(row.net)}</strong>`,
            ...(row.ineffective == null || row.redundantAdds == null || row.orphanRemoves == null
              ? [t('charts.awaitingVerification')]
              : [
                  `${t('charts.ineffective')} &nbsp; ${formatFull(row.ineffective)}`,
                  `${t('charts.redundantAdds')} &nbsp; ${formatFull(row.redundantAdds)}`,
                  `${t('charts.orphanRemoves')} &nbsp; ${formatFull(row.orphanRemoves)}`,
                ]),
          ].join('<br/>') + feedQualityTooltip(row.date, props.flagged) + notes
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        // The first and last dates align to the plot's edges: centred on the end ticks they ran off the canvas.
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels, formatter: (day: string) => axisDay(day, report !== null) },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis,
      // 133 days is more than fits legibly; the zoom starts on the most recent third and
      // the whole range stays reachable by dragging.
      dataZoom: report ? [] : [
        { type: 'inside', start: props.zoomStart, end: 100 },
        {
          type: 'slider',
          start: props.zoomStart,
          end: 100,
          height: 18,
          bottom: 4,
          borderColor: border,
          fillerColor: withAlpha(cssVar('--c-accent'), 0.13),
          handleStyle: { color: cssVar('--c-accent') },
          textStyle: { color: muted, fontSize: 9 },
          labelFormatter: (_: number, day: string) => axisDay(day),
        },
      ],
      series: [...series, ...noteMarks(noted.keys())],
    },
    { notMerge: true },
  )
}

let observer: ResizeObserver | null = null

onMounted(() => {
  if (!container.value) return
  chart.value = echarts.init(container.value, undefined, { renderer: 'canvas', ...reportInitOptions(report) })
  leaveWheelToPage(container.value)
  render()
  observer = new ResizeObserver(() => chart.value?.resize())
  observer.observe(container.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  chart.value?.dispose()
  chart.value = null
})

watch(() => [props.data, props.flagged, props.series, props.chart, props.zoomStart], render, { deep: true })
watch(notesByDay, render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="container" :style="{ height }" class="w-full" role="img" :aria-label="t('charts.activityLabel')" />
</template>
