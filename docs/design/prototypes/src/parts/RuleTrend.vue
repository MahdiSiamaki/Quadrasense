<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { edgeDateLabels } from '@/lib/chart-axis'
import { chartColor } from '@/lib/chart-colors'
import { legendPlace } from '@/lib/chart-legend'
import { setThemedOption } from '@/lib/chart-theme'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { formatCompact, formatFull } from '@/lib/format'
import type { RulePoint } from '../trend'
import { l } from '../useStage'

echarts.use([LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer])

/**
 * Fault F10: the product's planning trend (PlanningTrendChart.vue), which here never joins two points that were counted by
 * different methods. `both` draws the delivery of the change by each method, so the two lines meet there and the step is
 * seen. `gap` draws it by the new method only and leaves a place between the lines. `new` leaves out the older deliveries.
 * Points counted by the older method are rings and the others are dots, so colour is not what tells them apart.
 *
 * The plot also begins under the legend, however many lines that takes (fault F12): the name of the mark stands there. It
 * takes that height from the empty strip under the axis, so it is 3 px lower than today at most (9 at the largest text).
 */
const props = withDefaults(
  defineProps<{
    points: RulePoint[]
    series: Array<{ key: string; label: string; color: string }>
    unit: string
    show?: 'both' | 'gap' | 'new'
    height?: string
  }>(),
  { show: 'both', height: '16rem' },
)

interface Row extends RulePoint {
  blank?: boolean
}
const BLANK: Row = { label: '', heading: '', values: {}, blank: true }
const changed = computed(() => props.points.findIndex((p) => p.older && p.newer))
const rows = computed<Row[]>(() => {
  const at = changed.value
  if (at < 0 || props.show === 'both') return props.points
  const after = props.points.slice(at).map((p) => ({ ...p, older: undefined }))
  return props.show === 'new' ? after : [...props.points.slice(0, at), BLANK, ...after]
})
/** Where the mark stands: on the delivery counted both ways, or in the gap. */
const mark = computed(() => (props.show === 'new' ? -1 : props.show === 'gap' ? rows.value.findIndex((r) => r.blank) : changed.value))

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)

const LEGEND = { font: 11, mark: 10, gap: 8, pad: 5 }
const scale = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-scale')) || 1
const wide = (text: string, size: number) => echarts.format.getTextRect(text, `${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-sans')}`)
/**
 * The legend, a line at a time, and how far down it reaches. ECharts can break the lines itself, but a broken Persian legend
 * then begins with its last name, and a line is broken that would have fitted.
 */
function legend(width: number, color: string) {
  const size = LEGEND.font * scale()
  const lines: Array<{ names: string[]; width: number }> = []
  for (const { label } of props.series) {
    const name = LEGEND.mark + 6 + wide(label, size).width
    const last = lines.at(-1)
    if (last && last.width + LEGEND.gap + name <= width - 2 * LEGEND.pad) {
      last.names.push(label)
      last.width += LEGEND.gap + name
    } else lines.push({ names: [label], width: name })
  }
  const block = Math.max(...lines.map((line) => line.width))
  const high = wide('A', size).height
  return {
    end: LEGEND.pad + lines.length * high + (lines.length - 1) * LEGEND.gap,
    lines: lines.map((line, i) => {
      const place = legendPlace(line.names.map((name) => ({ name })))
      const look = { textStyle: { color, fontSize: LEGEND.font }, itemWidth: LEGEND.mark, itemHeight: LEGEND.mark, itemGap: LEGEND.gap }
      // Wider than the chart, so that this line is not broken again.
      return { data: line.names, ...place, ...look, width: 2 * width, top: i * (high + LEGEND.gap), ['left' in place ? 'left' : 'right']: block - line.width }
    }),
  }
}

function render() {
  if (!chart.value || !container.value) return
  const text = chartColor('--c-text-secondary')
  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')
  const ground = chartColor('--c-surface')
  const width = container.value.clientWidth
  const name = l('New counting method', 'روش شمارش جدید')
  const room = wide(name, 10 * scale())
  const names = legend(width, text)

  const line = (rule: 'older' | 'newer') =>
    props.series.map((s) => {
      const color = chartColor(s.color)
      return {
        name: s.label,
        type: 'line',
        data: rows.value.map((r) => r[rule]?.[s.key] ?? null),
        lineStyle: { width: 2, color },
        symbol: 'circle',
        symbolSize: rows.value.length > 40 ? 0 : 5,
        itemStyle: rule === 'older' ? { color: ground, borderColor: color, borderWidth: 1.5 } : { color },
      }
    })
  // The mark is on no class's line, because a click in the legend hides a class.
  const change = {
    id: 'change',
    type: 'line',
    data: [],
    markLine: {
      silent: true,
      symbol: 'none',
      lineStyle: { color: muted, type: 'dashed', width: 1 },
      label: { formatter: name, position: 'end', distance: 2, color: text, fontSize: 10, align: 'center' },
      data: mark.value < 0 ? [] : [{ xAxis: mark.value }],
    },
  }
  // The newer lines come first: the legend takes its marks from the first line of each name.
  const series = [...line('newer'), ...line('older'), change]

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: names.lines,
      grid: { left: 8, right: 8, top: Math.max(30, Math.ceil(names.end + room.height + 4)), bottom: 8, containLabel: true },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const row = rows.value[params[0]?.dataIndex ?? 0]
          if (!row || row.blank) return ''
          const quiet = (words: string) => `<span style="color: var(--c-text-secondary)">${words}</span>`
          const lines = props.series.map((s) => {
            const [older, newer] = [row.older?.[s.key], row.newer?.[s.key]]
            const first = `${s.label} &nbsp; ${formatFull(newer ?? older ?? 0)} ${props.unit}`
            return newer !== undefined && older !== undefined && newer !== older
              ? `${first}<br/>${quiet(`${formatFull(older)} ${l('by the older method', 'به روش قبلی')}`)}`
              : first
          })
          const head = `<strong>${row.heading}</strong>`
          return [row.newer || mark.value < 0 ? head : `${head} &nbsp; ${quiet(l('Older counting method', 'روش شمارش قبلی'))}`, ...lines].join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: rows.value.map((r) => r.label),
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      series,
    },
    { notMerge: true },
  )

  // Near an end the name of the mark would leave the canvas: there it ends, or begins, at its line.
  if (mark.value >= 0) {
    const x = chart.value.convertToPixel({ xAxisIndex: 0 }, mark.value) as unknown as number
    const half = room.width / 2 + 2
    if (x + half > width || x < half) chart.value.setOption({ series: [{ id: change.id, markLine: { label: { align: x < half ? 'left' : 'right' } } }] })
  }
}

let observer: ResizeObserver | null = null
onMounted(() => {
  if (!container.value) return
  chart.value = echarts.init(container.value, undefined, { renderer: 'canvas' })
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
watch(() => [props.points, props.series, props.show], render, { deep: true })
</script>

<template>
  <div ref="container" :style="{ height }" class="w-full" />
</template>
