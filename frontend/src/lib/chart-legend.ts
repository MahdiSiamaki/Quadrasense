import { directionOf, i18n } from '@/i18n'

/**
 * Where a chart's legend goes: in the corner above the plot where the line of reading ends, each mark before its
 * word.
 *
 * A legend is drawn into the canvas, which no CSS reaches, so in Persian it is turned round here: at the left, the
 * mark on the right of its word, and the entries the other way round, to be read from the right in the order the
 * chart draws them.
 */
export function legendPlace(series: ReadonlyArray<Record<string, unknown>>) {
  if (directionOf(i18n.global.locale.value) === 'ltr') return { top: 0, right: 0 }
  return { top: 0, left: 0, align: 'right', data: series.map((one) => one['name'] as string).reverse() }
}
