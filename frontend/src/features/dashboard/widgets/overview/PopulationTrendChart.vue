<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, MarkAreaComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { axisDay, formatCompact, formatDateBoth, formatFull, formatMonth, plainDay } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { edgeDateLabels } from '@/lib/chart-axis'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { chartColor } from '@/lib/chart-colors'
import { tooltipBounds } from '@/lib/chart-tooltip'
import { noteMarks, notesAt, notesByDay, noteTooltip } from '@/lib/chart-notes'
import { feedQualityMarkArea, feedQualityTooltip } from '@/lib/feed-quality-bands'
import type { TrendGrain } from './config'
import { bucketKey, type TrendBucket } from './populationTrend'

echarts.use([LineChart, GridComponent, TooltipComponent, MarkAreaComponent, CanvasRenderer])

/**
 * Active bindings over time: one line, by day, week or month.
 *
 * A bucket with no delivered day is a null, which ECharts draws as a break: the line never joins
 * across a day (or week) the source did not deliver. A delivered point with gaps on both sides would
 * have no segment to draw, so it alone carries a dot.
 *
 * The axis does not start at zero, on purpose: the population moves by a fraction of a percent a
 * day, and a zero-based axis would draw that as a flat line.
 *
 * No dataZoom: the dashboard's date range chooses the window, and an inside zoom would take the
 * mouse wheel from a page that scrolls.
 *
 * The lifecycle is ChangeTimeSeries' with one difference: the chart is not initialised while its
 * container has no size. A card that mounts collapsed or off-layout would otherwise start a canvas at
 * 0x0; the ResizeObserver initialises it once there is room.
 */
const props = withDefaults(
  defineProps<{
    buckets: TrendBucket[]
    grain: TrendGrain
    chart: 'line' | 'area'
    /** Delivered days the feed itself looked wrong, date to reason. */
    flagged?: ReadonlyMap<string, string>
    /** Drawn as a dashed line the axis always reaches, however far the figure is from it. */
    goal?: number | null
    goalDay?: string | null
    height?: string
  }>(),
  { flagged: () => new Map<string, string>(), goal: null, goalDay: null, height: '100%' },
)
const { t } = useI18n()

const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export the canvas is drawn at the export's pixel ratio, not the screen's (lib/report-mode).
const report = useReportMode()

/*
  Tokens are oklch, and ECharts needs a colour it can compute with, not only paint. Reading the
  custom property directly returned oklch, which drew correctly and then made the hovered point
  disappear - zrender cannot parse it. See chart-colors.
*/
const cssVar = chartColor

function axisLabel(key: string): string {
  return props.grain === 'month' ? formatMonth(key) : axisDay(key, report !== null)
}

function heading(bucket: TrendBucket): string {
  if (props.grain === 'month') return formatMonth(bucket.key)
  if (props.grain === 'week') return t('charts.weekOf', { date: formatDateBoth(bucket.key) })
  return plainDay(bucket.key)
}

function flaggedLine(bucket: TrendBucket): string {
  if (bucket.flaggedDays.length === 0) return ''
  if (props.grain === 'day') return feedQualityTooltip(bucket.key, props.flagged)
  const reasons = [...new Set(bucket.flaggedDays.map((d) => props.flagged.get(d)).filter(Boolean))].join(t('lists.separator'))
  const days = bucket.flaggedDays.length
  const key = props.grain === 'week' ? 'charts.feedFlaggedWeek' : 'charts.feedFlaggedMonth'
  return `<br/><em>${t(key, { n: formatFull(days), reasons }, days)}</em>`
}

function render() {
  if (!chart.value) return

  const muted = cssVar('--c-text-muted')
  const border = cssVar('--c-border')
  const line = cssVar('--viz-1')

  const keys = props.buckets.map((b) => b.key)
  const { goal, goalDay } = props
  const goalWords = goal === null ? '' : t(goalDay ? 'goal.lineBy' : 'goal.line', { n: formatCompact(goal), day: goalDay ? plainDay(goalDay) : '' })
  const drawn = new Set(keys)
  const noted = notesAt((day) => {
    const key = bucketKey(day, props.grain)
    return !report && drawn.has(key) ? key : null
  })
  const flaggedKeys = new Map(props.buckets.filter((b) => b.flaggedDays.length > 0).map((b) => [b.key, 'flagged']))
  const data = props.buckets.map((b, i) => {
    if (b.value === null) return null
    const isolated = (props.buckets[i - 1]?.value ?? null) === null && (props.buckets[i + 1]?.value ?? null) === null
    return isolated ? { value: b.value, symbol: 'circle', symbolSize: 5 } : { value: b.value, symbol: 'none' }
  })

  setThemedOption(
    chart.value,
    {
      animation: false,
      grid: { left: 8, right: 8, top: 28, bottom: 8 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        backgroundColor: cssVar('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: cssVar('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const bucket = props.buckets[params[0]?.dataIndex ?? 0]
          if (!bucket) return ''
          const notes = noteTooltip(noted.get(bucket.key))
          if (bucket.lastDelivered !== null && bucket.value === null) {
            return `<strong>${heading(bucket)}</strong><br/>${t('charts.awaitingVerification')}${notes}`
          }
          if (bucket.value === null || bucket.lastDelivered === null) {
            return `<strong>${heading(bucket)}</strong><br/>${t(props.grain === 'day' ? 'charts.notDelivered' : 'charts.noDayDelivered')}${notes}`
          }
          const lines = [`<strong>${heading(bucket)}</strong>`, `${t('charts.estimatedBindings')} &nbsp; ${formatFull(bucket.value)}`]
          if (props.grain !== 'day') {
            lines.push(
              t('charts.asOfLastDelivered', { day: plainDay(bucket.lastDelivered), n: formatFull(bucket.delivered) }, bucket.delivered),
            )
          }
          return lines.join('<br/>') + flaggedLine(bucket) + notes
        },
      },
      xAxis: {
        type: 'category',
        data: keys,
        // The first and last labels align to the plot's edges: centred on the end ticks they ran off the canvas.
        axisLabel: { color: muted, fontSize: 10, ...edgeDateLabels, formatter: axisLabel },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'value',
        name: t('charts.estimatedBindings'),
        nameTextStyle: { color: muted, fontSize: 10, align: 'left' },
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
        scale: true,
      },
      series: [
        {
          name: t('charts.estimatedBindings'),
          type: 'line',
          data,
          showSymbol: true,
          // Every symbol: on a category axis ECharts draws one only where an axis label falls, and a day with no delivered
          // neighbour - the KPI's day before the population is first built, a day between two gaps - was then not drawn at all.
          showAllSymbol: true,
          connectNulls: false,
          itemStyle: { color: line },
          lineStyle: { width: 2 },
          ...(props.chart === 'area' ? { areaStyle: { opacity: 0.15 } } : {}),
          markArea: feedQualityMarkArea(keys, flaggedKeys),
        },
        ...noteMarks(noted.keys()),
        // A series of its own, unseen: a mark alone does not stretch the axis, and the goal would be off the chart.
        ...(goal === null ? [] : [{
          type: 'line' as const, data: keys.map(() => goal), silent: true, symbol: 'none', lineStyle: { opacity: 0 }, itemStyle: { color: muted },
          markLine: {
            silent: true, symbol: 'none', data: [{ yAxis: goal }], lineStyle: { type: 'dashed' as const, color: cssVar('--c-text-secondary'), width: 1.5 },
            label: { position: 'insideStartTop' as const, color: cssVar('--c-text-secondary'), fontSize: 11, formatter: goalWords },
          },
        }]),
      ],
    },
    { notMerge: true },
  )
}

/** Starts the chart once the container has a size; never at 0x0. */
function ensureChart(): boolean {
  if (chart.value) return true
  const el = container.value
  if (!el || el.clientWidth === 0 || el.clientHeight === 0) return false
  chart.value = echarts.init(el, undefined, { renderer: 'canvas', ...reportInitOptions(report) })
  return true
}

let observer: ResizeObserver | null = null

onMounted(() => {
  if (!container.value) return
  if (ensureChart()) render()
  observer = new ResizeObserver(() => {
    if (chart.value) chart.value.resize()
    else if (ensureChart()) render()
  })
  observer.observe(container.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  chart.value?.dispose()
  chart.value = null
})

watch(() => [props.buckets, props.grain, props.chart, props.flagged, props.goal, props.goalDay], render, { deep: true })
watch(notesByDay, render)
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div ref="container" :style="{ height }" class="w-full" role="img" :aria-label="t('charts.trendLabel')" />
</template>
