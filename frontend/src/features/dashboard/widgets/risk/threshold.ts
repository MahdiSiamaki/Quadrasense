/**
 * Whether a risk list can be run at a threshold.
 *
 * A list holds values *more than* T, so the smallest value it asks for is T + 1. Values below the
 * rule's storage floor are never stored, so the list is complete only when T + 1 >= floor - the same
 * rule the risk page and the server apply. Below it, the widget refuses rather than show a list that
 * silently leaves out everything between T + 1 and the floor.
 */
import type { RiskRule } from '@/api/risk'
import { i18n } from '@/i18n'
import { formatFull } from '@/lib/format'

export function thresholdProblem(rule: Pick<RiskRule, 'floor' | 'threshold'>, override: number | null): string | null {
  if (override === null) {
    return rule.threshold === null ? i18n.global.t('risk.threshold.notCalibrated') : null
  }
  if (override + 1 < rule.floor) {
    return i18n.global.t('risk.threshold.belowFloor', { floor: formatFull(rule.floor), least: formatFull(rule.floor - 1) })
  }
  return null
}
