/**
 * How a card tells the grid what it needs.
 *
 * The card's frame wraps the widget in an element that always has the content's own height, even
 * while the card is stretched to the rest of its row, and hands it to the grid that provides this
 * registry. The grid watches those elements and sizes each card to fit. Outside a grid - the Add
 * widget preview, an export - nothing is provided and nothing is watched.
 */
import type { InjectionKey } from 'vue'

export interface FitContentRegistry {
  observe(content: HTMLElement): void
  unobserve(content: HTMLElement): void
}

export const FIT_CONTENT: InjectionKey<FitContentRegistry> = Symbol('dashboard-fit-content')

/** A canvas gets the space it is given. Ranked bars also need their labels
 * and gaps. Measuring the stretched parent makes the chart alternate between
 * 240px and its full height as soon as the last bar fits. */
export function minimumPlotHeight(plot: HTMLElement): number {
  if (plot.dataset.cardPlot !== 'bars') return 240
  let height = 0
  for (const bar of plot.firstElementChild?.children ?? []) {
    const style = getComputedStyle(bar)
    height += bar.getBoundingClientRect().height + (parseFloat(style.marginBlockStart) || 0) + (parseFloat(style.marginBlockEnd) || 0)
  }
  return Math.max(240, height)
}
