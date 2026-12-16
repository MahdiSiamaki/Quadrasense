<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { formatCompact, formatFull } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { setThemedOption, themed } from '@/lib/chart-theme'
import { edgeDateLabels } from '@/lib/chart-axis'
import { chartColor } from '@/lib/chart-colors'
import { legendLines } from '@/lib/chart-legend'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import type { TrendPoint } from './trend'

echarts.use([LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

/**
 * A planning class over deliveries: one line per class, on one axis, because they are counts of
 * the same unit and how they move against each other is the point.
 *
 * Points are deliveries, not calendar days: a per-number figure exists only for a delivery a
 * planning run was built for, so the gaps between them are real and drawn as such.
 */
const props = withDefaults(
  defineProps<{
    /** One per delivery: its name on the axis and in the tooltip, and each class's value. */
    points: TrendPoint[]
    /** The classes, in drawing order, with the token each is drawn in. */
    series: Array<{ key: string; label: string; color: string }>
    /** What the values count, said in the tooltip. */
    unit: string
    height?: string
  }>(),
  { height: '16rem' },
)

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export the canvas is drawn at the export's pixel ratio, not the screen's (lib/report-mode).
const report = useReportMode()

function render() {
  if (!chart.value) return

  const text = chartColor('--c-text-secondary')
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')

  const width = chart.value.getWidth()
  const font: { fontSize: number; fontFamily?: string } = themed({ textStyle: { fontSize: 11 } }).textStyle
  const measure = (word: string, size = font.fontSize) => echarts.format.getTextRect(word, `${size}px ${font.fontFamily}`)
  const legend = legendLines(props.series.map((s) => s.label), width, measure)
  const top = Math.max(30, Math.ceil(legend.end + 4))

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: legend.lines.map((line) => ({ ...line, textStyle: { color: text, fontSize: 11 } })),
      grid: { left: 8, right: 8, top, bottom: 8 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const point = props.points[params[0]?.dataIndex ?? 0]
          if (!point) return ''
          return [
            `<strong>${point.heading}</strong>`,
            ...props.series.map((s) => `${s.label} &nbsp; ${formatFull(point.values[s.key] ?? 0)} ${props.unit}`),
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: props.points.map((p) => p.label),
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      series: props.series.map((s) => ({
        name: s.label,
        type: 'line',
        data: props.points.map((p) => p.values[s.key] ?? 0),
        itemStyle: { color: chartColor(s.color) },
        lineStyle: { width: 2 },
        // A point a run exists for is marked, so a single run reads as one figure, not as a line.
        symbol: 'circle',
        symbolSize: props.points.length > 40 ? 0 : 5,
      })),
    },
    { notMerge: true },
  )
}

let observer: ResizeObserver | null = null

onMounted(() => {
  if (!container.value) return
  chart.value = echarts.init(container.value, undefined, { renderer: 'canvas', ...reportInitOptions(report) })
  render()
  observer = new ResizeObserver(() => {
    chart.value?.resize()
    render()
  })
  observer.observe(container.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  chart.value?.dispose()
  chart.value = null
})

watch(() => [props.points, props.series, props.unit], render, { deep: true })
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="container" :style="{ height }" class="w-full" />
</template>
