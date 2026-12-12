<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { useI18n } from 'vue-i18n'
import { CanvasRenderer } from 'echarts/renderers'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { chartColor } from '@/lib/chart-colors'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { timeTick, axisDay } from '@/lib/format'
import { today } from '@/lib/jalali'
import { plotBuckets, type ArchiveRange, type MetricResult } from './archive'

echarts.use([LineChart, LegendComponent, GridComponent, TooltipComponent, CanvasRenderer])
const { t } = useI18n()
const props = defineProps<{
  result: MetricResult
  range: ArchiveRange
  label: string
  format: (value: number) => string
  percent: boolean
  /** Free space: the lowest reading is the one to see. */
  low: boolean
}>()
const el = ref<HTMLElement>()
const revision = useChartRevision()
const report = useReportMode()
let chart: echarts.ECharts | undefined
let observer: ResizeObserver | undefined

function render() {
  if (!chart) return
  const ink = chartColor('--c-text-secondary')
  const border = chartColor('--c-border')
  const color = chartColor('--viz-1')
  const points = plotBuckets(props.result, props.range, props.low)
  const ticks = points.map(p => timeTick(p.at))
  const multiDay = Date.parse(props.range.to) - Date.parse(props.range.from) >= 86400000
  const mean = t('analysis.mean')
  const extreme = t(props.low ? 'analysis.min' : 'analysis.max')
  const showSymbol = props.result.points.length < 24
  setThemedOption(chart, {
    animation: false,
    grid: { top: 40, bottom: multiDay ? 48 : 30, left: 102, right: 50 },
    legend: { top: 0, data: [mean, extreme], textStyle: { color: ink } },
    tooltip: {
      ...tooltipBounds, trigger: 'axis', backgroundColor: chartColor('--c-surface-raised'),
      textStyle: { color: chartColor('--c-text') }, borderColor: border,
      valueFormatter: (v: unknown) => typeof v === 'number' ? props.format(v) : '—',
    },
    xAxis: {
      type: 'category', boundaryGap: false, data: ticks.map(t => t.title),
      axisLine: { lineStyle: { color: border } },
      axisLabel: {
        color: ink, hideOverlap: true,
        formatter: (_: string, i: number) => {
          const point = points[i]
          if (!point) return ''
          const day = multiDay ? axisDay(today(new Date(point.at))) + '\n' : ''
          return day + (ticks[i]?.label ?? '')
        },
      },
    },
    yAxis: {
      type: 'value', min: 0, splitNumber: 4, ...(props.percent ? { max: 100, interval: 25 } : {}),
      axisLabel: { color: ink, formatter: props.format }, splitLine: { lineStyle: { color: border } },
    },
    series: [{
      type: 'line', name: mean, data: points.map(p => p.mean),
      showSymbol, showAllSymbol: true, itemStyle: { color },
      areaStyle: { color, opacity: 0.1 }, lineStyle: { width: 2 },
    }, {
      type: 'line', name: extreme, data: points.map(p => p.extreme),
      showSymbol, showAllSymbol: true, itemStyle: { color: chartColor('--viz-2') },
      lineStyle: { width: 1.5, type: 'dashed' },
    }],
  }, { notMerge: true })
}
onMounted(() => {
  chart = echarts.init(el.value!, undefined, { renderer: 'canvas', ...reportInitOptions(report) })
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(el.value!)
  render()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
  chart = undefined
})
watch(() => [props.result, props.label], render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="el" dir="ltr" role="img" :aria-label="label" class="h-72 w-full" />
</template>
