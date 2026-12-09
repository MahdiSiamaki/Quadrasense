<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { ModelArrivals } from '@/api/modelArrivals'
import { chartColor } from '@/lib/chart-colors'
import { legendPlace } from '@/lib/chart-legend'
import { formatCompact, formatDate, formatDateBoth, formatFull, formatMonth, gregorianOf } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { tooltipBounds } from '@/lib/chart-tooltip'

echarts.use([BarChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

/**
 * Models first seen per month (or week): the ones GSMA knows, and the TACs it does not, stacked as
 * two parts of one count. The first weeks after the data starts are mostly models the initial
 * dump's month happened to miss, and the chart's caption says so where it is read.
 */
const props = withDefaults(defineProps<{ data: ModelArrivals; height?: string }>(), { height: '15rem' })
const { t } = useI18n()

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export the canvas is drawn at the export's pixel ratio, not the screen's (lib/report-mode).
const report = useReportMode()

/** Under a bar: a week by its first day, with the Gregorian date below it in a Persian export, which nobody can hover. */
function label(iso: string): string {
  if (props.data.grain === 'month') return formatMonth(iso)
  const gregorian = report ? gregorianOf(iso) : ''
  return gregorian ? `${formatDate(iso)}
${gregorian}` : formatDate(iso)
}

/** The tooltip's heading: a week by its first day, in Persian in both calendars. */
function heading(iso: string): string {
  return props.data.grain === 'month' ? formatMonth(iso) : formatDateBoth(iso)
}

function render() {
  if (!chart.value) return
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')
  const periods = props.data.periods
  const known = t('charts.arrivals.known')
  const unknown = t('charts.arrivals.unknown')
  const legend = legendPlace([{ name: known }, { name: unknown }])

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: { ...legend, textStyle: { color: chartColor('--c-text-secondary'), fontSize: 11 }, itemWidth: 10, itemHeight: 10 },
      // The axis title is drawn above the plot at its left. In English the legend is in the other corner; in Persian it
      // is at the left too, and the two were drawn over each other, so the title gets a row of its own, as in
      // ChangeTimeSeries.
      grid: { left: 8, right: 8, top: 'left' in legend ? 52 : 28, bottom: 8 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const p = periods[params[0]?.dataIndex ?? 0]
          if (!p) return ''
          return [
            `<strong>${heading(p.periodStart)}</strong>`,
            `${t('charts.arrivals.knownTooltip')} &nbsp; ${formatFull(p.knownModels)}`,
            `${unknown} &nbsp; ${formatFull(p.models - p.knownModels)}`,
          ].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: periods.map((p) => label(p.periodStart)),
        axisLabel: { color: muted, fontSize: 10, hideOverlap: true },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        name: t('charts.arrivals.axis'),
        nameTextStyle: { color: muted, fontSize: 10, align: 'left' },
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      series: [
        {
          name: known,
          type: 'bar',
          stack: 'models',
          data: periods.map((p) => p.knownModels),
          itemStyle: { color: chartColor('--viz-1') },
          barMaxWidth: 28,
        },
        {
          name: unknown,
          type: 'bar',
          stack: 'models',
          data: periods.map((p) => p.models - p.knownModels),
          itemStyle: { color: chartColor('--viz-null'), borderRadius: [4, 4, 0, 0] },
          barMaxWidth: 28,
        },
      ],
    },
    { notMerge: true },
  )
}

let observer: ResizeObserver | null = null
onMounted(() => {
  if (!container.value) return
  chart.value = echarts.init(container.value, undefined, { renderer: 'canvas', ...reportInitOptions(report) })
  render()
  observer = new ResizeObserver(() => chart.value?.resize())
  observer.observe(container.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart.value?.dispose()
  chart.value = null
})
watch(() => props.data, render, { deep: true })
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="container" :style="{ height }" class="w-full" role="img" :aria-label="t('charts.arrivals.label')" />
</template>
