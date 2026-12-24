/**
 * Change & Movement: what the daily files added and removed, who changed SIM or handset, which
 * vendors moved, and how a period compares with another.
 */
import { defineWidget, type FieldError } from '@/features/dashboard/types/widget'
import type { ChangeDailyConfig, PeriodComparisonConfig, SimHandsetConfig, VendorMovementConfig, WhatChangedConfig } from './config'
import ChangeDailyWidget from './ChangeDailyWidget.vue'
import PeriodComparisonWidget from './PeriodComparisonWidget.vue'
import SimHandsetWidget from './SimHandsetWidget.vue'
import VendorMovementWidget from './VendorMovementWidget.vue'
import WhatChangedWidget from './WhatChangedWidget.vue'

const NETWORK_WIDE = 'networkWideDailyMarts'
const SHADING_NEEDS_IMPORT_VIEW = 'needsImportViewWithout'

export const definitions = [
  defineWidget<WhatChangedConfig>({
    type: 'change.whatChanged',
    growth: 'figures',
    tags: ['what changed', 'summary', 'highlights', 'movement', 'week', 'month', 'in words'],
    aliases: ['highlights', 'insights', 'news', 'summary of changes'],
    icon: 'movement',
    unit: 'eachSentencesOwnUnit',
    source: 'GET /api/v1/dashboard/what-changed',
    timeScope: 'ownPeriodToLatestDaily',
    caveats: [NETWORK_WIDE, 'causeOnlyWhereItAddsUp'],
    component: WhatChangedWidget,
    fields: {
      over: { label: 'comparedWith', section: 'data', options: { day: 'theFileBefore', week: 'theWeekBefore', month: 'theMonthBefore' } },
      limit: { label: 'howManySentences', section: 'display', visual: true },
    },
    exports: { csv: false, image: true },
  }),

  defineWidget<ChangeDailyConfig>({
    type: 'change.daily',
    byDay: true,
    growth: 'chart',
    tags: ['daily', 'change', 'adds', 'removes', 'net', 'flow', 'over time'],
    aliases: ['daily adds', 'daily removes', 'net change', 'activations', 'deactivations'],
    icon: 'trend',
    unit: 'bindingsNumberSimHandset',
    source: 'GET /api/v1/dashboard/daily-changes',
    timeScope: 'everyDeliveredDayIn',
    caveats: [NETWORK_WIDE, 'daysWhoseFileLooked'],
    component: ChangeDailyWidget,
    fields: {
      series: {
        label: 'series',
        section: 'data',
        options: { added: 'added', removed: 'removed', net: 'netAddedMinusRemoved', ineffective: 'ineffective', cumulative: 'separatePopulation' },
      },
      chart: { label: 'daysFlowAs', section: 'display', options: { bar: 'bars', line: 'lines' }, visual: true },
      showFlagged: { label: 'shadeDaysFeedLooked', section: 'display', visual: true, help: SHADING_NEEDS_IMPORT_VIEW },
      showMissing: { label: 'nameMissingDays', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<SimHandsetConfig>({
    type: 'change.simHandset',
    byDay: true,
    growth: 'chart',
    tags: ['sim change', 'sim swap', 'handset change', 'device change', 'churn', 'daily'],
    aliases: ['SIM swap', 'device swap', 'handset swap', 'churn'],
    icon: 'movement',
    unit: 'numbersMsisdnsPerDay',
    source: 'GET /api/v1/dashboard/daily-churn',
    timeScope: 'everyDeliveredDayInDashboards',
    caveats: [
      NETWORK_WIDE,
      'sameDayDefinitionChange',
      'from20260727',
    ],
    component: SimHandsetWidget,
    fields: {
      series: { label: 'series', section: 'data', options: { simChanges: 'simChanges', deviceChanges: 'handsetChanges' } },
      chart: { label: 'drawAs', section: 'display', options: { line: 'lines', bar: 'bars' }, visual: true },
      showFlagged: { label: 'shadeDaysFeedLooked', section: 'display', visual: true, help: SHADING_NEEDS_IMPORT_VIEW },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<VendorMovementConfig>({
    type: 'change.vendorMovement',
    growth: 'chart',
    tags: ['vendor', 'movement', 'share', 'growth', 'gainers', 'losers', 'market share'],
    aliases: ['vendor growth', 'vendor share', 'brand movement'],
    icon: 'movement',
    unit: 'movementAddAndRemove',
    source: 'GET /api/v1/dashboard/vendor-movement',
    timeScope: 'movementDashboardsRangeShare',
    caveats: [
      'movementCountsEventsNot',
      'growthIsShownAgainst',
    ],
    component: VendorMovementWidget,
    fields: {
      rank: {
        label: 'measure',
        section: 'data',
        options: { movement: 'movementEventsInRange', share: 'sharePopulationNow', growth: 'growthAgainstNetwork' },
      },
      limit: { label: 'howManyVendors', section: 'data' },
      normalised: {
        label: 'netMovementAsOf',
        section: 'data',
        visibleWhen: (c) => c.rank === 'movement',
        help: 'makesVendorWithFifty',
      },
      display: { label: 'showAs', section: 'display', options: { chart: 'chart', table: 'table' }, visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<PeriodComparisonConfig>({
    type: 'change.periodComparison',
    growth: 'figures',
    tags: ['compare', 'comparison', 'period', 'previous', 'baseline', 'versus', 'week over week', 'month over month'],
    aliases: ['vs previous period', 'period over period', 'delta'],
    icon: 'compare',
    unit: 'metricsOwnAddOr',
    source: 'GET /api/v1/dashboard/daily-changes or /daily-churn',
    timeScope: 'dashboardsRangeAgainstBaseline',
    caveats: [
      NETWORK_WIDE,
      'missingDayAddsNothing',
    ],
    component: PeriodComparisonWidget,
    fields: {
      metric: {
        label: 'figure',
        section: 'data',
        options: {
          net: 'netChange',
          added: 'bindingsAdded',
          removed: 'bindingsRemoved',
          population: 'activeBindings',
          simChanges: 'simChanges',
          deviceChanges: 'handsetChanges',
        },
      },
      aggregate: {
        label: 'overEachPeriod',
        section: 'data',
        options: { total: 'totalPopulationLastDay', dailyAverage: 'averagePerDeliveredDay' },
      },
      baseline: { label: 'compareWith', section: 'data', options: { previous: 'periodBefore', custom: 'fixedDates' } },
      baselineFrom: { label: 'baselineFrom', section: 'data', visibleWhen: (c) => c.baseline === 'custom' },
      baselineTo: { label: 'baselineTo', section: 'data', visibleWhen: (c) => c.baseline === 'custom' },
      change: {
        label: 'showChangeAs',
        section: 'display',
        options: { both: 'both', absolute: 'difference', percent: 'percentage' },
        visual: true,
      },
    },
    validate: (c) => {
      const errors: FieldError[] = []
      if (c.baseline !== 'custom') return errors
      if (!c.baselineFrom) errors.push({ field: 'baselineFrom', reason: 'needsStart' })
      if (!c.baselineTo) errors.push({ field: 'baselineTo', reason: 'needsEnd' })
      if (c.baselineFrom && c.baselineTo && c.baselineFrom > c.baselineTo) {
        errors.push({ field: 'baselineTo', reason: 'endsBeforeStart' })
      }
      return errors
    },
    exports: { csv: true, image: true },
  }),
]
