<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { chartColor } from '@/lib/chart-colors'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { timeTick } from '@/lib/format'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])
const props = defineProps<{
  points: { at: string; value: number | null }[]
  label: string
  format: (value: number) => string
  percent: boolean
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
  const ticks = props.points.map(p => timeTick(p.at))
  setThemedOption(chart, {
    animation: false,
    grid: { top: 16, bottom: 30, left: 102, right: 40 },
    tooltip: {
      ...tooltipBounds, trigger: 'axis', backgroundColor: chartColor('--c-surface-raised'),
      textStyle: { color: chartColor('--c-text') }, borderColor: border,
      valueFormatter: (v: unknown) => typeof v === 'number' ? props.format(v) : '—',
    },
    xAxis: {
      type: 'category', boundaryGap: false, data: ticks.map(t => t.title),
      axisLine: { lineStyle: { color: border } },
      axisLabel: { color: ink, hideOverlap: true, formatter: (_: string, i: number) => ticks[i]?.label ?? '' },
    },
    yAxis: {
      type: 'value', min: 0, splitNumber: 4, ...(props.percent ? { max: 100, interval: 25 } : {}),
      axisLabel: { color: ink, formatter: props.format }, splitLine: { lineStyle: { color: border } },
    },
    series: [{
      type: 'line', name: props.label, data: props.points.map(p => p.value),
      showSymbol: props.points.length < 20, itemStyle: { color },
      areaStyle: { color, opacity: 0.1 }, lineStyle: { width: 2 },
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
watch(() => [props.points, props.label], render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="el" dir="ltr" role="img" :aria-label="label" class="h-64 w-full" />
</template>
