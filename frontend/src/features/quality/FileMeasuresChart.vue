<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { LineChart, ScatterChart } from 'echarts/charts'
import { DataZoomComponent, GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { FileMeasureDay } from '@/api/quality'
import { useChartRevision } from '@/lib/appearance'
import { fillCalendar, isMissing } from '@/lib/calendar'
import { edgeDateLabels } from '@/lib/chart-axis'
import { chartColor, withAlpha } from '@/lib/chart-colors'
import { legendPlace } from '@/lib/chart-legend'
import { noteMarks, notesAt, notesByDay, noteTooltip } from '@/lib/chart-notes'
import { setThemedOption } from '@/lib/chart-theme'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { leaveWheelToPage } from '@/lib/chart-zoom'
import { axisDay, formatCompact, formatFull, plainDay } from '@/lib/format'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'

echarts.use([LineChart, ScatterChart, DataZoomComponent, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

/**
 * One measure of the daily file, over the range it usually falls in. The range is drawn as a band so the
 * eye needs no figure to see a day outside it; the days outside carry a dot. A day with no file is a gap.
 */
const props = defineProps<{ days: FileMeasureDay[]; label: string }>()
const { t } = useI18n()
const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
const report = useReportMode()

function render() {
  if (!chart.value) return
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')
  const line = chartColor('--viz-1')
  const warning = chartColor('--c-warning')
  const days = fillCalendar(props.days)
  const dates = days.map((d) => d.date)
  const noted = notesAt((day) => (!report && dates.includes(day) ? day : null))
  const pick = (value: (d: FileMeasureDay) => number | null) => days.map((d) => (isMissing(d) ? null : value(d)))
  const band = { type: 'line', stack: 'usual', stackStrategy: 'all', symbol: 'none', silent: true, lineStyle: { opacity: 0 } }

  const named = [
    { name: props.label, itemStyle: { color: line } },
    { name: t('fileMeasures.range'), itemStyle: { color: withAlpha(line, 0.25) } },
    { name: t('fileMeasures.outside'), itemStyle: { color: warning } },
  ]
  const series = [
    // The band is two lines on one stack: up to its lower edge, unseen, and from there to its upper one.
    { ...band, id: 'low', data: pick((d) => d.low) },
    {
      ...band, id: 'range', name: named[1]!.name, itemStyle: named[1]!.itemStyle,
      areaStyle: { color: line, opacity: 0.16 }, data: pick((d) => (d.low === null || d.high === null ? null : d.high - d.low)),
    },
    { id: 'value', name: named[0]!.name, type: 'line', symbol: 'none', itemStyle: named[0]!.itemStyle, lineStyle: { width: 2 }, data: pick((d) => d.value) },
    { id: 'outside', name: named[2]!.name, type: 'scatter', symbolSize: 7, itemStyle: named[2]!.itemStyle, data: pick((d) => (d.flagged ? d.value : null)) },
    ...noteMarks(noted.keys()),
  ]

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: {
        data: named.map((n) => n.name), ...legendPlace(named),
        textStyle: { color: chartColor('--c-text-secondary'), fontSize: 11 }, itemWidth: 10, itemHeight: 10, selectedMode: false,
      },
      grid: { left: 8, right: 8, top: 32, bottom: report ? 24 : 46 },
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
          const usual = row.usual === null || row.low === null || row.high === null
            ? t('fileMeasures.tooFew')
            : t('fileMeasures.usual', { usual: formatFull(row.usual), low: formatFull(row.low), high: formatFull(row.high) })
          return [
            `<strong>${plainDay(row.date)}</strong>`,
            `${props.label} &nbsp; ${formatFull(row.value)}${row.flagged ? ` <em>${t('charts.feedTrend.flagged')}</em>` : ''}`,
            usual,
          ].join('<br/>') + notes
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
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      dataZoom: report ? [] : [
        { type: 'inside', start: 50, end: 100 },
        {
          type: 'slider', start: 50, end: 100, height: 18, bottom: 4,
          borderColor: border,
          fillerColor: withAlpha(chartColor('--c-accent'), 0.13),
          handleStyle: { color: chartColor('--c-accent') },
          textStyle: { color: muted, fontSize: 9 },
          labelFormatter: (_: number, day: string) => axisDay(day),
        },
      ],
      series,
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

watch(() => [props.days, props.label], render)
watch(notesByDay, render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="container" class="h-[18rem] w-full" role="img" :aria-label="t('fileMeasures.chartLabel', { measure: label })" />
</template>
