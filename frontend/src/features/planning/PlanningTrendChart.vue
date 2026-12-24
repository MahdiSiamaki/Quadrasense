<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { PlanningTrendPoint } from '@/api/planning'
import DateText from '@/design-system/DateText.vue'
import { formatCompact, formatFull } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { setThemedOption, themed } from '@/lib/chart-theme'
import { edgeDateLabels } from '@/lib/chart-axis'
import { chartColor } from '@/lib/chart-colors'
import { legendLines } from '@/lib/chart-legend'
import { noteMarks, notesAt, notesByDay, noteTooltip } from '@/lib/chart-notes'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { planningTrend, type TrendClass, type TrendPoint } from './trend'

echarts.use([LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

/**
 * A line follows one class under one counting method. A change of method can move
 * numbers between classes without anything changing on the network.
 *
 * Points are deliveries, not calendar days: a per-number figure exists only for a delivery a
 * planning run was built for, so the gaps between them are real and drawn as such.
 */
const props = defineProps<{
  points: TrendPoint[] | PlanningTrendPoint[]
  series: TrendClass[]
  unit: string
  fill?: boolean
}>()
const { t } = useI18n()
const trend = computed(() => planningTrend(props.points, props.series))
const change = computed(() => trend.value.changes[0])

/** A point is a delivery, so a day's note stands on the first delivery that could show what happened. */
const noted = computed(() => {
  const { rows } = trend.value
  const first = rows.find((row) => row.date)?.date
  return notesAt((day) => {
    if (report || !first || day < first) return null
    const at = rows.findIndex((row) => row.date !== null && row.date >= day)
    return at < 0 ? null : at
  })
})

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export the canvas is drawn at the export's pixel ratio, not the screen's (lib/report-mode).
const report = useReportMode()

function tooltip(index: number) {
  const { rows, methods } = trend.value
  const row = rows[index]
  if (!row) return ''
  const present = methods.filter((method) => row.counts.has(method))
  const current = present[0]!
  const quiet = (words: string) => `<span style="color: var(--c-text-secondary)">${words}</span>`
  const head = `<strong>${echarts.format.encodeHTML(row.heading)}</strong>`
  const lines = props.series.map(({ key, label }) => {
    const value = row.counts.get(current)![key] ?? 0
    const line = `${echarts.format.encodeHTML(label)} &nbsp; ${formatFull(value)} ${props.unit}`
    const previous = present.slice(1).map((method) => row.counts.get(method)![key] ?? 0)
    return [line, ...previous.filter((n) => n !== value).map((n) =>
      quiet(t('screens.planning.olderCount', { count: formatFull(n) })))].join('<br/>')
  })
  const title = current === methods[0] ? head : `${head} &nbsp; ${quiet(t('screens.planning.olderMethod'))}`
  return [title, ...lines].join('<br/>') + noteTooltip(noted.value.get(index))
}

function render() {
  if (!chart.value) return

  const text = chartColor('--c-text-secondary')
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')

  const width = chart.value.getWidth()
  const font: { fontSize: number; fontFamily?: string } = themed({ textStyle: { fontSize: 11 } }).textStyle
  const measure = (word: string, size = font.fontSize) => echarts.format.getTextRect(word, `${size}px ${font.fontFamily}`)
  const legend = legendLines(props.series.map((s) => s.label), width, measure)
  const { rows, lines, changes } = trend.value
  const ground = chartColor('--c-surface')
  const name = t('screens.planning.newMethod')
  const room = measure(name, (font.fontSize * 10) / 11)
  // Both plots in a pair start at the same offset, even though only one has a mark.
  const top = Math.max(30, Math.ceil(legend.end + room.height + 4))
  const series = lines.map((line) => {
    const color = chartColor(line.color)
    return {
      name: line.label,
      type: 'line',
      data: line.data,
      lineStyle: { width: 2, color },
      itemStyle: line.older ? { color: ground, borderColor: color, borderWidth: 1.5 } : { color },
      symbol: 'circle',
      symbolSize: changes.length || rows.length <= 40 ? 5 : 0,
    }
  })
  // Each mark belongs to the chart, so hiding either line of a class leaves it in place.
  const marks = changes.map(({ index }, i) => ({
    id: `method-${i}`,
    type: 'line',
    data: [],
    silent: true,
    markLine: {
      silent: true,
      symbol: 'none',
      lineStyle: { color: muted, type: 'dashed', width: 1 },
      label: { formatter: name, position: 'end', distance: 2, color: text, fontSize: 10, align: 'center' },
      data: [{ xAxis: index }],
    },
  }))

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: legend.lines.map((line) => ({ ...line, textStyle: { color: text, fontSize: 11 } })),
      grid: { left: 8, right: 8, top, bottom: 8, outerBoundsMode: 'same', outerBoundsContain: 'axisLabel' },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => tooltip(params[0]?.dataIndex ?? 0),
      },
      xAxis: {
        type: 'category',
        data: rows.map((p) => p.label),
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      series: [...series, ...marks, ...noteMarks(noted.value.keys())],
    },
    { notMerge: true },
  )

  const inward = marks.flatMap(({ id }, i) => {
    const x = chart.value!.convertToPixel({ xAxisIndex: 0 }, changes[i]!.index) as unknown as number
    const half = room.width / 2 + 2
    if (x >= half && x + half <= width) return []
    return [{ id, markLine: { label: { align: x < half ? 'left' : 'right' } } }]
  })
  if (inward.length) setThemedOption(chart.value, { series: inward })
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
watch(notesByDay, render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div :class="fill ? 'relative h-full min-h-64' : 'h-64'">
    <div ref="container" class="h-full w-full" :class="{ 'absolute inset-0': fill }" />
  </div>
  <I18nT
    v-if="change"
    :keypath="change.rise ? 'screens.planning.methodChange' : 'screens.planning.methodGap'"
    tag="p"
    scope="global"
    class="mt-2 text-xs leading-relaxed text-pretty text-[var(--c-text-secondary)]"
  >
    <template #date><DateText :value="change.date" /></template>
    <template #count>{{ change.rise && formatCompact(change.rise.count) }}</template>
    <template #label>{{ change.rise?.label }}</template>
  </I18nT>
</template>
