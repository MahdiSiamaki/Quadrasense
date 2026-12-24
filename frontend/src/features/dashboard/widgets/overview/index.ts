/**
 * Overview & Population: the headline figures and the population over time.
 */
import { defineWidget, type OptionId } from '@/features/dashboard/types/widget'
import type { KpiConfig, KpiSummaryConfig, PopulationTrendConfig } from './config'
import { KPI_METRIC_OPTIONS, KPI_METRIC_SPECS, KPI_METRICS, type KpiMetric } from './kpiMetrics'
import KpiWidget from './KpiWidget.vue'
import KpiSummaryWidget from './KpiSummaryWidget.vue'
import PopulationTrendWidget from './PopulationTrendWidget.vue'

const NUMBER_FORMAT: Record<string, OptionId> = { compact: 'compact126m', full: 'full12612345' }

const hasGoal = (config: { goal?: number | null }) => typeof config.goal === 'number'
const QUALITY_METRICS: KpiMetric[] = ['unknownDeviceBindings', 'malformedImeiBindings', 'unregisteredTacBindings']

export const definitions = [
  defineWidget<KpiConfig>({
    type: 'metric.kpi',
    growth: 'figures',
    tags: ['kpi', 'figure', 'total', 'count', 'headline', 'population'],
    aliases: ['number', 'stat', 'big number', 'active bindings', 'subscribers', 'handsets', 'SIM cards', 'coverage'],
    icon: 'kpi',
    unit: 'metricsOwnUnitBindings',
    source: 'GET /api/v1/dashboard/kpi',
    timeScope: 'currentPopulationAsOf',
    caveats: [
      'subscribersSimCardsAnd',
      'bindingStaysActiveUntil',
    ],
    presets: KPI_METRICS.map((metric) => ({
      key: metric,
      name: KPI_METRIC_SPECS[metric].label,
      group: QUALITY_METRICS.includes(metric) ? ('quality' as const) : undefined,
      config: { metric },
      title: KPI_METRIC_SPECS[metric].label,
    })),
    component: KpiWidget,
    fields: {
      metric: { label: 'figure', section: 'data', options: KPI_METRIC_OPTIONS },
      numberFormat: { label: 'numberFormat', section: 'display', options: NUMBER_FORMAT, visual: true },
      precision: { label: 'decimalsOfPercentage', section: 'display', visual: true, help: 'forTacCoverageAnd' },
      showDefinition: { label: 'showDefinitionI', section: 'display', visual: true },
      showQualifier: { label: 'showQualifierUnderFigure', section: 'display', visual: true },
      goal: { label: 'goal', section: 'data', help: 'goalOfFigure' },
      goalSide: { label: 'goalSide', section: 'data', options: { atLeast: 'atLeast', atMost: 'atMost' }, visibleWhen: hasGoal },
      goalDay: { label: 'goalDay', section: 'data', visibleWhen: hasGoal },
    },
    exports: { csv: true, image: true },
    chrome: 'bare',
    ignoreSavedHeight: true,
  }),

  defineWidget<KpiSummaryConfig>({
    type: 'metric.kpiSummary',
    growth: 'figures',
    tags: ['kpi', 'summary', 'figures', 'headline', 'population'],
    aliases: ['kpi row', 'overview', 'totals'],
    icon: 'kpi',
    unit: 'eachFiguresOwnUnit',
    source: 'GET /api/v1/dashboard/kpi',
    timeScope: 'currentPopulationAsOf',
    caveats: ['subscribersSimCardsAnd'],
    component: KpiSummaryWidget,
    fields: {
      metrics: { label: 'figures', section: 'data', options: KPI_METRIC_OPTIONS },
      numberFormat: { label: 'numberFormat', section: 'display', options: NUMBER_FORMAT, visual: true },
      precision: { label: 'decimalsOfPercentage', section: 'display', visual: true },
      showDefinition: { label: 'showDefinitionsI', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<PopulationTrendConfig>({
    type: 'population.trend',
    byDay: true,
    growth: 'chart',
    tags: ['trend', 'population', 'growth', 'over time', 'history'],
    aliases: ['bindings over time', 'active bindings trend', 'population history'],
    icon: 'trend',
    unit: 'bindingsNumberSimHandsetNever',
    source: 'GET /api/v1/dashboard/daily-changes',
    timeScope: 'everyDeliveredDayIn',
    caveats: [
      'networkWideDailyMartsHave',
      'weekOrMonthShows',
    ],
    component: PopulationTrendWidget,
    fields: {
      grain: { label: 'grain', section: 'data', options: { day: 'day', week: 'isoWeek', month: 'month' } },
      chart: { label: 'chart', section: 'display', options: { line: 'line', area: 'area' }, visual: true },
      showFlagged: { label: 'shadeDaysFeedLooked', section: 'display', visual: true, help: 'needsImportViewWithout' },
      showMissing: { label: 'nameMissingDays', section: 'display', visual: true },
      goal: { label: 'goal', section: 'data', help: 'goalOnChart' },
      goalDay: { label: 'goalDay', section: 'data', visibleWhen: hasGoal },
    },
    exports: { csv: true, image: true },
  }),
]
