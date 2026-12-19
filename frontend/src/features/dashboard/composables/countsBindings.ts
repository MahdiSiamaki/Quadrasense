import { defaultConfig, typeSpec } from '../registry/contract'
import type { DashboardLens, WidgetInstance } from '../types/definition'
import { effectiveLens } from './lens'

// Ask the same question as the card, including a card-specific measure
// that overrides the dashboard or the link.
export function countsBindings(widget: Pick<WidgetInstance, 'type' | 'config' | 'overrides'>, defaults: DashboardLens, url: DashboardLens) {
  const { type, overrides } = widget
  const spec = typeSpec(type)
  if (!spec) return false
  if (spec.measures.length) return effectiveLens(spec, defaults, url, overrides).countBy === 'bindings'
  const config = { ...defaultConfig(type), ...widget.config }
  switch (type) {
    case 'metric.kpi':
    case 'metric.kpiSummary': {
      const metrics = type === 'metric.kpi' ? [config.metric] : config.metrics
      return Array.isArray(metrics) && metrics.some(metric =>
        typeof metric === 'string' && (metric.endsWith('Bindings') || metric === 'tacCoveragePercent'))
    }
    case 'population.trend':
    case 'quality.enrichment':
    case 'change.daily':
    case 'change.vendorMovement':
      return true
    case 'change.periodComparison':
      return !['simChanges', 'deviceChanges'].includes(String(config.metric))
    case 'tools.explorerAggregate':
      return (config.query as { dataset?: string } | undefined)?.dataset === 'Bindings'
    default:
      return false
  }
}
