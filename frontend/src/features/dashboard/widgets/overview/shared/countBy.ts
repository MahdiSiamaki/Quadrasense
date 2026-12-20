/**
 * The count unit in words.
 *
 * The grain is a binding - number + SIM + handset. Subscribers and handsets are distinct counts the
 * marts estimate with uniq() (HyperLogLog, ~0.5% error), so wherever one is shown it says so.
 */
import type { CountBy } from '@/api/dashboard'
import { i18n } from '@/i18n'

/** "Counted by bindings." / "Counted by subscribers (estimated)." - the first words of a caption. */
export function countedBy(countBy: CountBy): string {
  return i18n.global.t('dashboard.cards.countedBy', { measure: countMeasure(countBy) })
}

/** The unit as a sentence names it: "bindings", "subscribers (estimated)". */
export function countMeasure(countBy: CountBy): string {
  return i18n.global.t(`dashboard.cards.measure.${countBy}`)
}

/** The unit beside a figure: a tooltip's "1,234 subscribers (estimated)", a column heading. */
export function countUnit(countBy: CountBy): string {
  return i18n.global.t(`dashboard.cards.unit.${countBy}`)
}
