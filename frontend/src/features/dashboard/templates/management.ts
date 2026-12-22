import type { DashboardTemplate } from './types'
import { widget } from './build'

/**
 * The estate on one page for a person who decides rather than investigates: how many, how ready for what is
 * coming, and where the customers are moving. The planning cards need planning.view; without it the page keeps
 * its key figures and trend, and names what it left out.
 */
export const management: DashboardTemplate = {
  key: 'management',
  version: 1,
  name: 'Management',
  words: 'management',
  definition: {
    schemaVersion: 1,
    defaults: { countBy: 'bindings', includeUnknownDevice: false, range: 'last90' },
    refreshMinutes: 0,
    widgets: [
      widget('w_mgfigures', 'metric.kpiSummary', 'Key figures', {
        metrics: ['distinctSubscribers', 'distinctSims', 'distinctDevices', 'physicalPhones', 'tacCoveragePercent'],
      }, 0, 0, 12, 3),
      widget('w_mgtrend', 'population.trend', null, {}, 0, 3, 12, 8),
      widget('w_mgsunset', 'planning.classes', '2G/3G sunset', { view: 'sunset' }, 0, 11, 6, 5),
      widget('w_mgesim', 'planning.classes', 'eSIM readiness', { view: 'esim' }, 6, 11, 6, 5),
      widget('w_mgslots', 'planning.classes', 'Second SIM', { view: 'slots' }, 0, 16, 6, 5),
      widget('w_mgclasses', 'device.classMix', 'Device class mix', {}, 6, 16, 6, 5),
      widget('w_mgbrands', 'planning.brands', 'Brand retention', { limit: 8 }, 0, 21, 6, 10),
      widget('w_mgchanges', 'planning.lifecycle', 'Handset changes', { limit: 6 }, 6, 21, 6, 10),
      widget('w_mgmachines', 'planning.iot', 'IoT fleet', { split: 'exposure' }, 0, 31, 6, 8),
      widget('w_mgvendors', 'device.top', 'Top vendors', { dimension: 'vendorCanonical', limit: 8 }, 6, 31, 6, 8),
    ],
  },
}
