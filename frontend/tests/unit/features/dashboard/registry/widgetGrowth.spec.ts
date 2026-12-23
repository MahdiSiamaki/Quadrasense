import { expect, it } from 'vitest'
import { allWidgets } from '@/features/dashboard/registry'

it('assigns the approved growth to every type and preserves the eleven content sizing exceptions', () => {
  const widgets = allWidgets()
  expect(widgets).toHaveLength(37)
  expect(widgets.filter(w => w.ignoreSavedHeight)).toHaveLength(11)
  const types = (growth: string) => widgets.filter(w => w.growth === growth).map(w => w.type).sort()
  expect(types('chart')).toEqual([
    'change.daily',
    'change.simHandset',
    'change.vendorMovement',
    'device.modelArrivals',
    'planning.classes',
    'population.trend',
    'quality.feedTrend',
    'risk.distribution',
    'risk.simChangeEvidence',
  ])
  expect(types('list')).toEqual([
    'device.distribution',
    'device.newModels',
    'device.top',
    'ops.blockages',
    'ops.recentImports',
    'planning.brands',
    'planning.iot',
    'planning.lifecycle',
    'quality.flaggedDays',
    'quality.signals',
    'risk.deviceTypes',
    'risk.evidenceQuality',
    'risk.list',
    'risk.overview',
    'risk.status',
    'tools.explorerAggregate',
  ])
  expect(types('figures')).toEqual([
    'change.periodComparison',
    'device.capabilities',
    'device.classMix',
    'metric.kpi',
    'metric.kpiSummary',
    'ops.freshness',
    'ops.importStatus',
    'ops.tacVersion',
    'ops.workerHealth',
    'quality.enrichment',
    'tools.modelNetworkAge',
    'tools.quickLookup',
  ])
})
