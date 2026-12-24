import type { PlanningClass, PlanningNumbersView } from '@/api/planning'
import { i18n } from '@/i18n'
import { serviceText } from '@/i18n/service'
import type { TrendClass } from './trend'

/** One colour a class, on Planning's pages and on the dashboard cards that show the same run. */
export const CLASS_COLORS: Record<string, string> = {
  'ready-lte': '--viz-3',
  'ready-lpwan': '--viz-2',
  exposed: '--viz-6',
  'not-assessable': '--viz-null',
  capable: '--viz-1',
  'not-capable': '--viz-5',
  'not-stated': '--viz-null',
  'both-slots': '--viz-3',
  'one-slot': '--viz-1',
  'single-sim': '--viz-5',
  'not-known': '--viz-null',
}

/** A class in the reader's words: the slots view sends codes, the older two the API's own labels. */
export function classLabel(view: PlanningNumbersView, c: Pick<PlanningClass, 'class' | 'label'>): string {
  return view === 'slots' ? i18n.global.t(`slots.class.${c.class}`) : serviceText(c.label)
}

export function classSeries(view: PlanningNumbersView, classes: PlanningClass[] | undefined): TrendClass[] {
  return (classes ?? []).map((c) => ({ key: c.class, label: classLabel(view, c), color: CLASS_COLORS[c.class] ?? '--viz-null' }))
}
