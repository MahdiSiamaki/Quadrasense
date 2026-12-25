import type { FigureAlert } from '@/api/alerts'
import { segmentName } from '@/features/dashboard/composables/segmentNames'
import { metricSpec } from '@/features/dashboard/widgets/overview/kpiMetrics'
import { i18n } from '@/i18n'
import { bucketLabel } from '@/lib/buckets'
import { formatFull, formatPercent, isolated } from '@/lib/format'

/** What a figure is counted over, in words: "Samsung · Smartphone". Empty for the whole network. */
export function filterWords(filter: FigureAlert['filter']): string {
  const parts = [filter.vendor, filter.deviceType, filter.operatingSystem].filter((v) => !!v).map((v) => isolated(bucketLabel(v!)))
  if (filter.tac) parts.push(`TAC ${isolated(filter.tac)}`)
  if (filter.segment) parts.push(isolated(segmentName(filter.segment)))
  return parts.join(' · ')
}

/** A figure in its own unit. */
export const figure = (metric: FigureAlert['metric'], value: number) => (metricSpec(metric).percent ? formatPercent(value, 1) : formatFull(value))

/** "Rises above 115,000,000" */
export const ruleWords = (alert: Pick<FigureAlert, 'metric' | 'rule' | 'value'>) =>
  i18n.global.t(`alerts.rule.${alert.rule}`, { n: alert.rule === 'moves' ? formatPercent(alert.value, 1) : figure(alert.metric, alert.value) })
