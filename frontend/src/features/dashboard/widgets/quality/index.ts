/**
 * Data Quality: what the feed is made of and where it went wrong - enrichment, the daily checks,
 * the days to be careful with, and the identifier and sequence categories. Facts about the feed,
 * never about a subscriber.
 */
import { defineWidget, type OptionId } from '@/features/dashboard/types/widget'
import type { EnrichmentConfig, FeedTrendConfig, FlaggedDaysConfig, SignalsConfig } from './config'
import EnrichmentWidget from './EnrichmentWidget.vue'
import FeedTrendWidget from './FeedTrendWidget.vue'
import FlaggedDaysWidget from './FlaggedDaysWidget.vue'
import SignalsWidget from './SignalsWidget.vue'

const CHECK_OPTIONS: Record<string, OptionId> = {
  ShiftedImei: 'imeisShiftedByOne',
  MultiNumberSim: 'simsWithSeveralNumbers',
  MalformedImei: 'malformedImeis',
  UnknownDevice: 'unknownDeviceRows',
}

export const definitions = [
  defineWidget<EnrichmentConfig>({
    type: 'quality.enrichment',
    growth: 'figures',
    tags: ['enrichment', 'gsma', 'tac', 'coverage', 'malformed', 'unknown device', 'quality'],
    aliases: ['TAC coverage breakdown', 'enrichment', 'unregistered TAC'],
    icon: 'quality',
    unit: 'bindingsNumberSimHandsetFour',
    source: 'GET /api/v1/dashboard/kpi',
    timeScope: 'currentPopulationAsOf',
    caveats: ['onlyMalformedImeiIs'],
    component: EnrichmentWidget,
    fields: {
      display: { label: 'showAs', section: 'display', options: { figures: 'fourFigures', table: 'tableWithShares' }, visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<FeedTrendConfig>({
    type: 'quality.feedTrend',
    byDay: true,
    growth: 'chart',
    tags: ['feed quality', 'trend', 'shifted imei', 'multi-number sim', 'malformed', 'daily', 'checks'],
    aliases: ['feed checks', 'data quality over time', 'file quality'],
    icon: 'trend',
    unit: 'eachChecksRate0',
    source: 'GET /api/v1/quality/days',
    timeScope: 'everyMeasuredDayIn',
    caveats: ['dayIsFlaggedWhen', 'needsImportView'],
    component: FeedTrendWidget,
    fields: {
      checks: { label: 'checks', section: 'data', options: CHECK_OPTIONS },
      measure: { label: 'measure', section: 'data', options: { rate: 'rate', count: 'rows' } },
      display: { label: 'showAs', section: 'display', options: { chart: 'chart', table: 'table' }, visual: true },
      showReference: {
        label: 'drawWhereEachCheck',
        section: 'display',
        visual: true,
        visibleWhen: (c) => c.measure === 'rate' && c.display === 'chart',
      },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<FlaggedDaysConfig>({
    type: 'quality.flaggedDays',
    growth: 'list',
    tags: ['flagged', 'missing', 'days', 'gaps', 'feed defects', 'calendar'],
    aliases: ['flagged days', 'missing days', 'bad days'],
    icon: 'calendar',
    unit: 'days',
    source: 'GET /api/v1/quality/days and /api/v1/imports/freshness',
    timeScope: 'dashboardsDateRange',
    caveats: ['needsImportView', 'missingDaysComeFrom'],
    component: FlaggedDaysWidget,
    fields: {
      include: { label: 'include', section: 'data', options: { flagged: 'daysOutOfLine', missing: 'daysNeverDelivered' } },
      limit: { label: 'howMany', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<SignalsConfig>({
    type: 'quality.signals',
    growth: 'list',
    tags: ['quality', 'signals', 'identifiers', 'sequences', 'lifetimes', 'categories'],
    aliases: ['data quality', 'identifier faults', 'binding periods'],
    icon: 'quality',
    unit: 'bindingsNumbersOrEstimated',
    source: 'GET /api/v1/quality/signals',
    timeScope: 'newestPublishedMeasuresRun',
    caveats: ['bindingCanBeIn', 'simsAndImeisAre', 'needsImportView'],
    component: SignalsWidget,
    fields: {
      groups: {
        label: 'groups',
        section: 'data',
        options: { identifiers: 'identifiers', sequences: 'sequences', lifetimes: 'bindingPeriods' },
      },
      unit: { label: 'count', section: 'data', options: { bindings: 'bindings', numbers: 'numbers', sims: 'simsEst', imeis: 'imeisEst' } },
      display: { label: 'showAs', section: 'display', options: { table: 'table', bar: 'barChart' }, visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),
]
