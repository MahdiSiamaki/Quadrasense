<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { CHECK_LABELS, flaggedDays, type FeedQualityCheck, type FeedQualityDay, type FeedQualityResponse } from '@/api/quality'
import { fillCalendar, isMissing } from '@/lib/calendar'
import { edgeDateLabels } from '@/lib/chart-axis'
import { chartColor } from '@/lib/chart-colors'
import { legendPlace } from '@/lib/chart-legend'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { leaveWheelToPage } from '@/lib/chart-zoom'
import { noteMarks, notesAt, notesByDay, noteTooltip } from '@/lib/chart-notes'
import { feedQualityMarkArea } from '@/lib/feed-quality-bands'
import { axisDay, formatCompact, formatFull, formatPercent, plainDay } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { CHECK_COLOURS, checkCount, checkRate, checkThreshold } from './feedTrend'

echarts.use([LineChart, DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

/**
 * The checks' daily rates or row counts on one axis - one unit either way - with flagged days shaded
 * and, for rates, each check's flagging line dashed in its own colour. A day with no file is a gap.
 */
const props = withDefaults(
  defineProps<{
    days: FeedQualityDay[]
    response: FeedQualityResponse | undefined
    checks: FeedQualityCheck[]
    measure: 'rate' | 'count'
    showReference: boolean
    height?: string
    zoomStart?: number
  }>(),
  { height: '18rem', zoomStart: 0 },
)

const { t } = useI18n()
const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export: every day drawn, no zoom, the canvas at the export's pixel ratio (lib/report-mode).
const report = useReportMode()

function render() {
  if (!chart.value) return
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')
  const days = fillCalendar(props.days)
  const dates = days.map((d) => d.date)
  const flagged = flaggedDays(props.response)
  const rate = props.measure === 'rate'

  const series = props.checks.map((check, i) => {
    const colour = chartColor(CHECK_COLOURS[check])
    const threshold = rate && props.showReference ? checkThreshold(props.response, check) : null
    return {
      name: CHECK_LABELS[check],
      type: 'line',
      data: days.map((d) => (isMissing(d) ? null : rate ? (checkRate(d, check) ?? null) : checkCount(d, check))),
      itemStyle: { color: colour },
      lineStyle: { width: 2 },
      symbol: 'none',
      markArea: i === 0 ? feedQualityMarkArea(dates, flagged) : undefined,
      markLine:
        threshold !== null
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: colour, type: 'dashed', width: 1 },
              label: { show: false },
              data: [{ yAxis: threshold }],
            }
          : undefined,
    }
  })

  const legend = legendPlace(series)
  const noted = notesAt((day) => (!report && dates.includes(day) ? day : null))

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: { ...legend, textStyle: { color: chartColor('--c-text-secondary'), fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
      // The axis title is drawn above the plot at its left. In English the legend is in the other corner; in Persian it
      // is at the left too, so the title gets a row of its own, as in ChangeTimeSeries.
      grid: { left: 8, right: 8, top: 'left' in legend ? 52 : 30, bottom: 24 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const row = days[params[0]?.dataIndex ?? 0]
          if (!row) return ''
          const notes = noteTooltip(noted.get(row.date))
          if (isMissing(row)) return `<strong>${plainDay(row.date)}</strong><br/>${t('charts.notDelivered')}${notes}`
          const lines = props.checks.map((c) => {
            const finding = row.findings.find((f) => f.check === c)
            const count = checkCount(row, c)
            const value = rate ? (finding ? formatPercent(finding.rate * 100, 2) : '—') : t('charts.feedTrend.rows', { n: formatFull(count) }, count)
            return `${CHECK_LABELS[c]} &nbsp; ${value}${finding?.flagged ? ` <em>${t('charts.feedTrend.flagged')}</em>` : ''}`
          })
          const file = t('charts.feedTrend.fileRows', { n: formatFull(row.rows) }, row.rows)
          return [`<strong>${plainDay(row.date)}</strong>`, file, ...lines].join('<br/>') + notes
        },
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels, formatter: (day: string) => axisDay(day, report !== null) },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        name: t(rate ? 'charts.feedTrend.axisRate' : 'charts.feedTrend.axisRows'),
        nameTextStyle: { color: muted, fontSize: 10, align: 'left' },
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => (rate ? formatPercent(v * 100, v < 0.01 ? 2 : 0) : formatCompact(v)) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      dataZoom: report ? [] : [{ type: 'inside', start: props.zoomStart, end: 100 }],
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

watch(() => [props.days, props.checks, props.measure, props.showReference, props.zoomStart], render, { deep: true })
watch(notesByDay, render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div
    ref="container"
    :style="{ height }"
    class="w-full"
    role="img"
    :aria-label="t(measure === 'rate' ? 'charts.feedTrend.labelRate' : 'charts.feedTrend.labelCount')"
  />
</template>
