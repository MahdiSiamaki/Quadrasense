import type { DashboardTemplate } from './types'

/**
 * Keep file activity and the end-of-day population independently configurable.
 *
 * It is also what `/` opens for anyone who has not chosen a default, so an old link with
 * ?vendor=…&countBy=handsets lands on the view it always did.
 */
export const devicePopulation: DashboardTemplate = {
  key: 'device-population',
  version: 7,
  name: 'Device population',
  words: 'devicePopulation',
  definition: {
    schemaVersion: 1,
    defaults: { countBy: 'bindings', includeUnknownDevice: false, range: 'all' },
    refreshMinutes: 0,
    widgets: [
      { id: 'w_dpfreshness', type: 'ops.freshness', configVersion: 1, title: 'Data freshness', subtitle: null,
        config: { showPipeline: true, showTac: true }, overrides: {}, layout: { x: 0, y: 0, w: 12, h: 4 } },

      // The page's KPI row: one card, one menu, its figures side by side.
      { id: 'w_dpkpirow', type: 'metric.kpiSummary', configVersion: 1, title: 'Key figures', subtitle: null,
        config: {
          metrics: ['activeBindings', 'distinctSubscribers', 'distinctSims', 'distinctDevices', 'physicalPhones', 'tacCoveragePercent'],
          numberFormat: 'compact', precision: 1, showDefinition: true,
        },
        overrides: {}, layout: { x: 0, y: 4, w: 12, h: 3 } },

      { id: 'w_dpchanged', type: 'change.whatChanged', configVersion: 1, title: 'What changed', subtitle: null,
        config: { over: 'week', limit: 5 }, overrides: {}, layout: { x: 0, y: 7, w: 12, h: 5 } },
      { id: 'w_dpactive', type: 'population.trend', configVersion: 1, title: null, subtitle: null,
        config: { grain: 'day', chart: 'line', showFlagged: true, showMissing: true },
        overrides: {}, layout: { x: 0, y: 12, w: 12, h: 8 } },

      { id: 'w_dpdailychange', type: 'change.daily', configVersion: 1, title: 'Daily network activity', subtitle: null,
        config: { series: ['added', 'removed', 'net', 'ineffective'], chart: 'bar', showFlagged: true, showMissing: true },
        overrides: {}, layout: { x: 0, y: 20, w: 12, h: 10 } },

      { id: 'w_dpchurn', type: 'change.simHandset', configVersion: 1, title: 'SIM and handset changes', subtitle: null,
        config: { series: ['simChanges', 'deviceChanges'], chart: 'line', showFlagged: true },
        overrides: {}, layout: { x: 0, y: 30, w: 6, h: 10 } },
      { id: 'w_dpvendormove', type: 'change.vendorMovement', configVersion: 1, title: 'Vendor movement', subtitle: null,
        config: { rank: 'movement', limit: 5, display: 'chart', normalised: false },
        overrides: {}, layout: { x: 6, y: 30, w: 6, h: 10 } },

      { id: 'w_dpclassmix', type: 'device.classMix', configVersion: 1, title: 'Device class mix', subtitle: null,
        config: { display: 'composition' }, overrides: {}, layout: { x: 0, y: 40, w: 12, h: 3 } },

      { id: 'w_dpcapability', type: 'device.capabilities', configVersion: 1, title: 'Network & SIM capability', subtitle: null,
        config: { capabilities: ['LTE', '5G', 'eSIM', 'IMS emergency calling'], showVolteNote: true },
        overrides: {}, layout: { x: 0, y: 43, w: 12, h: 7 } },

      { id: 'w_dpvendors', type: 'device.top', configVersion: 1, title: 'Top vendors', subtitle: null,
        config: { dimension: 'vendorCanonical', limit: 10, display: 'bar', sort: 'count', showValues: true, showPercent: true, excludeUnknownBucket: false, clickToFilter: true },
        overrides: {}, layout: { x: 0, y: 50, w: 6, h: 9 } },
      { id: 'w_dpmodels', type: 'device.top', configVersion: 1, title: 'Top models', subtitle: null,
        config: { dimension: 'marketingName', limit: 10, display: 'bar', sort: 'count', showValues: true, showPercent: true, excludeUnknownBucket: true, clickToFilter: false },
        overrides: {}, layout: { x: 6, y: 50, w: 6, h: 9 } },

      { id: 'w_dpdevicetypes', type: 'device.distribution', configVersion: 1, title: 'Device types', subtitle: null,
        config: { dimension: 'deviceType', limit: 10, display: 'table', showPercent: true, clickToFilter: true },
        overrides: {}, layout: { x: 0, y: 59, w: 6, h: 9 } },
      { id: 'w_dposes', type: 'device.distribution', configVersion: 1, title: 'Operating systems', subtitle: null,
        config: { dimension: 'operatingSystem', limit: 10, display: 'table', showPercent: true, clickToFilter: true },
        overrides: {}, layout: { x: 6, y: 59, w: 6, h: 9 } },
    ],
  },
}
