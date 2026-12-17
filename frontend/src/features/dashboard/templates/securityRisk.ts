import type { DashboardTemplate } from './types'
import { widget } from './build'

/**
 * Lead with the rule totals, then compare readiness and evidence quality.
 * Both lists still wait for an explicit Run. Every widget still needs
 * risk.view, and a list also the lookup permission of the unit it names.
 */
export const securityRisk: DashboardTemplate = {
  key: 'security-risk',
  version: 2,
  name: 'Security & Risk',
  words: 'securityRisk',
  definition: {
    schemaVersion: 1,
    defaults: { range: 'last90' },
    refreshMinutes: 0,
    widgets: [
      widget('w_sroverview', 'risk.overview', 'Overview per rule', {}, 0, 0, 12, 8),
      widget('w_srstatus', 'risk.status', 'Risk signals: readiness', {}, 0, 8, 6, 7),
      widget('w_srevidence', 'risk.evidenceQuality', 'Evidence quality', {}, 6, 8, 6, 7),
      widget('w_srsimchange', 'risk.simChangeEvidence', 'SIM-change evidence', {}, 0, 15, 12, 9),
      widget('w_srdistribution', 'risk.distribution', 'SIMs per handset: distribution', { rule: 'SharedImeiSims30' }, 0, 24, 6, 9),
      widget('w_srdevicetypes', 'risk.deviceTypes', 'Handsets per SIM: device types', { rule: 'HighDeviceCount30' }, 6, 24, 6, 9),
      widget('w_srlistsims', 'risk.list', 'SIMs in many handsets, 30 days', { rule: 'HighDeviceCount30' }, 0, 33, 6, 10),
      widget('w_srlistnumbers', 'risk.list', 'Repeated SIM changes, 7 days', { rule: 'RepeatedSimChange7' }, 6, 33, 6, 10),
    ],
  },
}
