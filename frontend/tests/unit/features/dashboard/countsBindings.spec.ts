import { expect, it } from 'vitest'
import { countsBindings } from '@/features/dashboard/composables/countsBindings'

it('matches the measure of the card, including its override and fixed metrics', () => {
  const card = { type: 'device.top', config: {}, overrides: {} }
  expect(countsBindings(card, {}, {})).toBe(true)
  expect(countsBindings(card, {}, { countBy: 'handsets' })).toBe(false)
  expect(countsBindings({ ...card, overrides: { countBy: 'bindings' } }, {}, { countBy: 'handsets' })).toBe(true)
  expect(countsBindings({ ...card, type: 'metric.kpi', config: { metric: 'distinctSims' } }, {}, {})).toBe(false)
  expect(countsBindings({ ...card, type: 'metric.kpiSummary', config: { metrics: ['activeBindings'] } }, {}, {})).toBe(true)
  expect(countsBindings({ ...card, type: 'ops.workerHealth' }, {}, {})).toBe(false)
})
