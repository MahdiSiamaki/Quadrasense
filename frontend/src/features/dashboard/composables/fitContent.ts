/**
 * How a card tells the grid what it needs.
 *
 * The card's frame wraps the widget in an element that always has the content's own height, even
 * while the card is stretched to the rest of its row, and hands it to the grid that provides this
 * registry. The grid watches those elements and sizes each card to fit, and so does the Add widget
 * preview, with the same measure. In an export nothing is provided and nothing is watched.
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

/**
 * How tall `box` - the element that sets the card's height - must be for the content to fit, from the
 * wrapper the card's frame draws around it. A plot is counted at its minimum, not at the room it was
 * given, and its neighbours as they are; a list says what it needs itself.
 */
export function neededBoxHeight(content: HTMLElement, box: HTMLElement): number {
  const body = content.parentElement
  if (!body) return box.clientHeight
  const style = getComputedStyle(body)
  const room = body.clientHeight - (parseFloat(style.paddingBlockStart) || 0) - (parseFloat(style.paddingBlockEnd) || 0)
  const plot = content.querySelector<HTMLElement>('[data-card-plot]')
  const details = content.querySelector<HTMLDetailsElement>('details[open]')
  const list = content.querySelector<HTMLElement>('[data-list-min]')
  // Measure the plot's neighbours independently of the space the plot has been given.
  const natural = plot
    ? room - plot.getBoundingClientRect().height + minimumPlotHeight(plot)
        + (details && details.parentElement ? Math.max(0, details.parentElement.scrollHeight - details.parentElement.clientHeight) : 0)
    : list ? Number(list.dataset.listMin) : content.getBoundingClientRect().height
  return box.clientHeight - room + natural
}
