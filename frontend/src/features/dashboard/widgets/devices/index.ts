/**
 * Device Intelligence: what the population is made of - vendors, models, types, capability - and
 * which models are new to the network.
 */
import { defineWidget, type OptionId } from '@/features/dashboard/types/widget'
import {
  CAPABILITY_OPTIONS,
  type CapabilitiesConfig,
  type ClassMixConfig,
  type DistributionConfig,
  type ModelArrivalsConfig,
  type NewModelsConfig,
  type TopConfig,
} from './config'
import CapabilitiesWidget from './CapabilitiesWidget.vue'
import ClassMixWidget from './ClassMixWidget.vue'
import DistributionWidget from './DistributionWidget.vue'
import ModelArrivalsWidget from './ModelArrivalsWidget.vue'
import NewModelsWidget from './NewModelsWidget.vue'
import TopWidget from './TopWidget.vue'

const COUNT_UNIT = 'bindingsOrEstimatedSubscribers'
const ESTIMATE = 'subscribersAndHandsetsAre'

const TOP_DIMENSIONS: Record<string, OptionId> = {
  vendorCanonical: 'vendor',
  manufacturer: 'manufacturerAsGsmaNames',
  marketingName: 'model',
  tac: 'tacModelCode',
}

export const definitions = [
  defineWidget<TopConfig>({
    type: 'device.top',
    growth: 'list',
    tags: ['top', 'ranking', 'vendor', 'model', 'brand', 'tac', 'manufacturer'],
    aliases: ['top vendors', 'top models', 'top brands', 'top TACs', 'market share'],
    icon: 'bar',
    unit: COUNT_UNIT,
    source: 'GET /api/v1/dashboard/top',
    timeScope: 'currentPopulationAsOf',
    caveats: [
      ESTIMATE,
      'subscribersOverlapAcrossVendors',
      'clickToFilterWorks',
    ],
    presets: [
      {
        key: 'vendors',
        name: 'Top vendors',
        config: { dimension: 'vendorCanonical', excludeUnknownBucket: false, clickToFilter: true },
        title: 'Top vendors',
      },
      {
        key: 'models',
        name: 'Top models',
        tags: ['popular models', 'handset models'],
        config: { dimension: 'marketingName', excludeUnknownBucket: true, clickToFilter: false },
        title: 'Top models',
      },
      {
        key: 'tacs',
        name: 'Top TACs',
        config: { dimension: 'tac', display: 'table', excludeUnknownBucket: false, clickToFilter: true },
        title: 'Top TACs',
      },
    ],
    component: TopWidget,
    fields: {
      dimension: { label: 'rankBy', section: 'data', options: TOP_DIMENSIONS },
      limit: { label: 'howMany', section: 'data' },
      excludeUnknownBucket: {
        label: 'leaveOutUnknownDevice',
        section: 'data',
        help: 'recommendedForModels8',
      },
      display: { label: 'showAs', section: 'display', options: { bar: 'barChart', table: 'table' }, visual: true },
      sort: { label: 'order', section: 'display', options: { count: 'largestFirst', name: 'alphabetical' }, visual: true },
      showValues: { label: 'showCounts', section: 'display', visual: true },
      showPercent: { label: 'showShares', section: 'display', visual: true },
      clickToFilter: {
        label: 'clickToFilterDashboard',
        section: 'display',
        visual: true,
        visibleWhen: (c) => c.dimension === 'vendorCanonical' || c.dimension === 'tac',
      },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<DistributionConfig>({
    type: 'device.distribution',
    growth: 'list',
    tags: ['distribution', 'breakdown', 'device type', 'operating system', 'os', 'split'],
    aliases: ['device types', 'operating systems', 'os share', 'platform'],
    icon: 'table',
    unit: COUNT_UNIT,
    source: 'GET /api/v1/dashboard/distribution',
    timeScope: 'currentPopulationAsOf',
    caveats: [ESTIMATE, 'operatingSystemsAreNormalised'],
    presets: [
      {
        key: 'deviceTypes',
        name: 'Device types',
        config: { dimension: 'deviceType' },
        title: 'Device types',
      },
      {
        key: 'operatingSystems',
        name: 'Operating systems',
        config: { dimension: 'operatingSystem' },
        title: 'Operating systems',
      },
    ],
    component: DistributionWidget,
    fields: {
      dimension: { label: 'splitBy', section: 'data', options: { deviceType: 'deviceType', operatingSystem: 'operatingSystem' } },
      limit: { label: 'howMany', section: 'data' },
      display: { label: 'showAs', section: 'display', options: { table: 'table', bar: 'barChart' }, visual: true },
      showPercent: { label: 'showShares', section: 'display', visual: true },
      clickToFilter: { label: 'clickToFilterDashboard', section: 'display', visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<ClassMixConfig>({
    type: 'device.classMix',
    growth: 'figures',
    tags: ['class', 'mix', 'iot', 'm2m', 'smartphone', 'feature phone', 'composition'],
    aliases: ['device classes', 'iot share', 'machine share'],
    icon: 'composition',
    unit: COUNT_UNIT,
    source: 'GET /api/v1/dashboard/device-class-mix',
    timeScope: 'currentPopulationAsOf',
    caveats: [ESTIMATE, 'networkWidePreComputed'],
    component: ClassMixWidget,
    fields: {
      display: { label: 'showAs', section: 'display', options: { composition: 'compositionBar', table: 'table' }, visual: true },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<CapabilitiesConfig>({
    type: 'device.capabilities',
    growth: 'figures',
    tags: ['capability', 'lte', '5g', 'esim', 'ims', 'readiness', 'network'],
    aliases: ['5G readiness', 'eSIM support', '4G', 'VoLTE'],
    icon: 'capability',
    unit: COUNT_UNIT,
    source: 'GET /api/v1/dashboard/capabilities',
    timeScope: 'currentPopulationAsOf',
    caveats: [
      ESTIMATE,
      'networkWidePreComputed',
      'capabilitiesOverlapSoBars',
      'volteIsNotIn',
    ],
    component: CapabilitiesWidget,
    fields: {
      capabilities: {
        label: 'capabilities',
        section: 'data',
        options: CAPABILITY_OPTIONS,
      },
      showVolteNote: {
        label: 'explainWhyVolteIs',
        section: 'display',
        visual: true,
        help: 'gsmaRowCountIn',
      },
    },
    exports: { csv: true, image: true },
    ignoreSavedHeight: true,
  }),

  defineWidget<NewModelsConfig>({
    type: 'device.newModels',
    growth: 'list',
    tags: ['new', 'models', 'arrivals', 'first seen', 'launch', 'network age'],
    aliases: ['new devices', 'new handsets', 'recent models', 'first seen'],
    icon: 'device',
    unit: 'modelsTacsHandsetsNow',
    source: 'GET /api/v1/devices/new-models',
    timeScope: 'firstSeenWithinDashboards',
    caveats: [
      'firstSeenIsFirst',
      'modelsInInitialDump',
      'firstWeeksAfterData',
    ],
    component: NewModelsWidget,
    fields: {
      brand: { label: 'brandContains', section: 'data', help: 'leaveEmptyForEvery' },
      deviceType: { label: 'deviceType', section: 'data', help: 'exactlyAsGsmaNames' },
      knownOnly: { label: 'knownToGsmaOnly', section: 'data' },
      limit: { label: 'howMany', section: 'data' },
    },
    exports: { csv: true, image: true },
  }),

  defineWidget<ModelArrivalsConfig>({
    type: 'device.modelArrivals',
    growth: 'chart',
    tags: ['arrivals', 'new models', 'over time', 'trend', 'first seen'],
    aliases: ['models per month', 'new model trend'],
    icon: 'calendar',
    unit: 'modelsTacsAndHow',
    source: 'GET /api/v1/devices/arrivals',
    timeScope: 'everyPeriodSinceFirst',
    caveats: ['firstWeeksAfterDataStarts'],
    component: ModelArrivalsWidget,
    fields: {
      grain: { label: 'period', section: 'data', options: { month: 'month', week: 'week' } },
      display: { label: 'showAs', section: 'display', options: { chart: 'chart', table: 'table' }, visual: true },
    },
    exports: { csv: true, image: true },
  }),
]
