<script setup lang="ts">
import DataTable from '@/design-system/DataTable.vue'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts/core'
import { BarChart } from 'echarts/charts'
import { GridComponent, LegendComponent, MarkAreaComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { RULE_UNITS, type RiskDistribution } from '@/api/risk'
import { chartColor } from '@/lib/chart-colors'
import { legendPlace } from '@/lib/chart-legend'
import { formatCompact, formatFull } from '@/lib/format'
import { useChartRevision } from '@/lib/appearance'
import { reportInitOptions, useReportMode } from '@/lib/report-mode'
import { setThemedOption } from '@/lib/chart-theme'
import { tooltipBounds } from '@/lib/chart-tooltip'

echarts.use([BarChart, GridComponent, LegendComponent, MarkAreaComponent, TooltipComponent, CanvasRenderer])

/**
 * Where a rule's threshold sits in the spread of its values.
 *
 * Bars count entities per value range; the vertical axis is logarithmic, because the ranges hold
 * from a million entities down to a handful and a linear axis would show one bar. Clean counts
 * are drawn strong from the threshold up and pale below it, and the count before the screens sits
 * beside each in neutral grey - the gap between the two is what the feed defects added.
 */
const props = withDefaults(
  defineProps<{
    data: RiskDistribution
    height?: string
    /** Clean counts, the counts before the screens, or both (the default) where the rule has both. */
    values?: 'clean' | 'raw' | 'both'
    /** Shade the listed range and label it with the threshold. */
    showThreshold?: boolean
  }>(),
  { height: '16rem', values: 'both', showThreshold: true },
)

const { t } = useI18n()
const container = ref<HTMLElement | null>(null)
const chart = shallowRef<echarts.ECharts | null>(null)
const revision = useChartRevision()
// In an export the canvas is drawn at the export's pixel ratio, not the screen's (lib/report-mode).
const report = useReportMode()

const labels = computed(() =>
  props.data.buckets.map((b) =>
    b.to === null
      ? t('charts.riskDistribution.orMore', { n: formatFull(b.from) })
      : b.to - b.from === 1
        ? formatFull(b.from)
        : `${formatFull(b.from)}–${formatFull(b.to - 1)}`,
  ),
)

/** What the rule counts, by its code; the API's own word for a rule this page does not know. */
const unit = computed(() => RULE_UNITS[props.data.rule] ?? props.data.unit)

/** The first bucket wholly above the threshold. */
const firstListed = computed(() => {
  const threshold = props.data.threshold
  return threshold === null || !props.showThreshold ? -1 : props.data.buckets.findIndex((b) => b.from > threshold)
})

/** Whether each series is drawn: raw only where the rule has it. */
const drawRaw = computed(() => props.values !== 'clean' && props.data.buckets.some((b) => b.raw !== null))
const drawClean = computed(() => props.values !== 'raw' || !drawRaw.value)

function render() {
  if (!chart.value) return

  const muted = chartColor('--c-text-muted')
  const border = chartColor('--c-border')
  const clean = chartColor('--viz-1')
  const grey = chartColor('--viz-null')
  const hasRaw = drawRaw.value
  const both = hasRaw && drawClean.value
  const threshold = props.data.threshold
  // The listed range, shaded, with the threshold as its label: a category axis has no position
  // between two bars for a line to stand on.
  const listed =
    firstListed.value >= 0
      ? {
          silent: true,
          itemStyle: { color: chartColor('--c-accent'), opacity: 0.07 },
          label: {
            show: true,
            position: 'insideTop',
            formatter: t('charts.riskDistribution.listed', { n: formatFull(threshold ?? 0) }),
            color: chartColor('--c-text-secondary'),
            fontSize: 10,
          },
          data: [[{ xAxis: labels.value[firstListed.value] }, { xAxis: labels.value[labels.value.length - 1] }]],
        }
      : undefined

  const before = t('charts.riskDistribution.before')
  const cleanName = t('charts.riskDistribution.clean')
  const legend = legendPlace([{ name: before }, { name: cleanName }])

  setThemedOption(
    chart.value,
    {
      animation: false,
      legend: both
        ? { ...legend, textStyle: { color: chartColor('--c-text-secondary'), fontSize: 11 }, itemWidth: 10, itemHeight: 10 }
        : undefined,
      // The axis title is drawn above the plot at its left. In Persian the legend is there too, so the title gets a
      // row of its own, as in ChangeTimeSeries.
      grid: { left: 8, right: 8, top: both ? ('left' in legend ? 52 : 28) : 12, bottom: 8 },
      tooltip: {
        ...tooltipBounds,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: chartColor('--c-surface-raised'),
        borderColor: border,
        textStyle: { color: chartColor('--c-text'), fontSize: 12 },
        formatter: (params: Array<{ dataIndex: number }>) => {
          const i = params[0]?.dataIndex ?? 0
          const b = props.data.buckets[i]
          if (!b) return ''
          const lines = [
            `<strong>${labels.value[i]} ${unit.value}</strong>`,
            t('charts.riskDistribution.entities', { n: formatFull(b.clean) }, b.clean),
          ]
          if (b.raw !== null) lines.push(t('charts.riskDistribution.beforeScreens', { n: formatFull(b.raw) }))
          if (threshold !== null) {
            lines.push(`<em>${t(b.from > threshold ? 'charts.riskDistribution.listedAtThreshold' : 'charts.riskDistribution.underThreshold')}</em>`)
          }
          return lines.join('<br/>')
        },
      },
      xAxis: {
        type: 'category',
        data: labels.value,
        name: unit.value,
        nameLocation: 'middle',
        nameGap: 28,
        nameTextStyle: { color: muted, fontSize: 10 },
        axisLabel: { color: muted, fontSize: 10, interval: 0, rotate: labels.value.length > 9 ? 35 : 0 },
        axisLine: { lineStyle: { color: border } },
      },
      yAxis: {
        type: 'log',
        logBase: 10,
        min: 1,
        name: t('charts.riskDistribution.axis'),
        nameTextStyle: { color: muted, fontSize: 10, align: 'left' },
        axisLabel: { color: muted, fontSize: 10, formatter: (v: number) => formatCompact(v) },
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
      },
      series: [
        ...(hasRaw
          ? [
              {
                name: before,
                type: 'bar',
                data: props.data.buckets.map((b) => (b.raw ? b.raw : null)),
                itemStyle: { color: grey, borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 14,
                barGap: '15%',
                markArea: drawClean.value ? undefined : listed,
              },
            ]
          : []),
        ...(drawClean.value
          ? [
              {
                name: cleanName,
                type: 'bar',
                data: props.data.buckets.map((b, i) => ({
                  value: b.clean ? b.clean : null,
                  // Outside the listed range dimmed; with the threshold hidden, nothing is.
                  itemStyle: { color: clean, opacity: !props.showThreshold || (firstListed.value >= 0 && i >= firstListed.value) ? 1 : 0.4 },
                })),
                itemStyle: { borderRadius: [4, 4, 0, 0] },
                barMaxWidth: 14,
                markArea: listed,
              },
            ]
          : []),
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

watch(() => [props.data, props.values, props.showThreshold], render, { deep: true })
watch(revision, () => requestAnimationFrame(render))
</script>

<template>
  <div :class="{ 'flex h-full flex-col': height === '100%' }">
    <div ref="container" :style="{ height }" :class="{ 'min-h-0 flex-1': height === '100%' }" :data-card-plot="height === '100%' ? true : undefined" class="w-full" role="img" :aria-label="t('charts.riskDistribution.label', { unit })" />
    <!-- The same figures as a table, for screen readers and for reading exact values. -->
    <details v-if="!report" class="mt-1 text-2xs text-[var(--c-text-muted)]">
      <summary class="cursor-pointer">{{ t('charts.riskDistribution.asTable') }}</summary>
      <DataTable
        :label="t('charts.riskDistribution.asTable')"
        :rows="data.buckets"
        :row-key="b => b.from"
        compact
      >
        <template #headers>
          <th scope="col" class="font-medium">{{ unit }}</th>
          <th scope="col" class="text-end font-medium">{{ t('charts.riskDistribution.clean') }}</th>
          <th v-if="data.buckets.some((b) => b.raw !== null)" scope="col" class="py-0.5 text-end font-medium">
            {{ t('charts.riskDistribution.before') }}
          </th>
        </template>
        <template #cells="{ row: b, index: i }">
          <td class="tabular">{{ labels[i] }}</td>
          <td class="tabular text-end">{{ formatFull(b.clean) }}</td>
          <td v-if="b.raw !== null" class="tabular text-end">{{ formatFull(b.raw) }}</td>
        </template>
      </DataTable>
    </details>
  </div>
</template>
