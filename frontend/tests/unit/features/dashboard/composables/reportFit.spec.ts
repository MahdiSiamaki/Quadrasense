import { afterEach, describe, expect, it } from 'vitest'
import { csvMessage, fitReport, imagePages, showImagePage, measureRows, splitRows, verticalOverflow } from '@/features/dashboard/composables/reportFit'

/*
  happy-dom lays nothing out, so each test gives the elements the measurements a browser would: what the
  functions do with them is the rule under test. That they hold in a real layout is proven by measuring real
  exports (ADR-016 §11, 2026-11-09).
*/

function measured(element: HTMLElement, sizes: { scrollHeight?: number; clientHeight?: number; height?: number; top?: number }) {
  if (sizes.scrollHeight !== undefined) Object.defineProperty(element, 'scrollHeight', { configurable: true, get: () => sizes.scrollHeight })
  if (sizes.clientHeight !== undefined) Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => sizes.clientHeight })
  if (sizes.top !== undefined) Object.defineProperty(element, 'offsetTop', { configurable: true, get: () => sizes.top })
  if (sizes.height !== undefined) element.getBoundingClientRect = () => ({ height: sizes.height } as DOMRect)
  return element
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('an expanded list taller than a PNG', () => {
  it('carries each visible row once across pages and leaves short neighbours behind', () => {
    const report = document.createElement('div')
    const grid = document.createElement('div')
    grid.className = 'grid'
    report.append(grid)
    measured(report, { height: 10180 })
    measured(grid, { height: 10080 })
    for (const [id, count] of [['a', 247], ['b', 193], ['c', 3]] as const) {
      const card = document.createElement('section')
      card.dataset.widgetId = id
      grid.append(measured(card, { height: 10080, top: 100 }))
      card.innerHTML = '<div data-report-body><div class="report-list"><table><tbody>' +
        '<tr><td>value</td></tr>'.repeat(count) +
        '<tr data-extra-row><td>hidden</td></tr></tbody></table><footer>1 more</footer></div></div>'
      measured(card.querySelector<HTMLElement>('[data-report-body]')!, { height: 10000 })
      measured(card.querySelector<HTMLElement>('.report-list')!, { height: count * 40 + 120 })
      for (const tr of card.querySelectorAll('tr')) measured(tr, { height: 40 })
    }

    const pages = imagePages(report, 7000)
    expect(pages.map(page => page.ids)).toEqual([['a', 'b', 'c'], ['a', 'b']])
    for (const [id, total] of [['a', 247], ['b', 193]] as const) {
      const first = pages[0]!.slices.get(id)!
      expect(first.start).toBe(0)
      expect(first.end).toBe(166)
      expect(pages[1]!.slices.get(id)).toEqual({ start: first.end, end: total })
      expect(first.end * 40 + 200 + 148).toBeLessThanOrEqual(7000)
    }
    showImagePage(report, pages[0]!)
    const card = grid.querySelector('section')!
    expect(card.querySelectorAll('tr:not([data-extra-row]):not([style])')).toHaveLength(pages[0]!.slices.get('a')!.end)
    expect(card.querySelector('footer')!.style.display).toBe('none')
  })
})

describe('fitting a report for a copy that cannot scroll', () => {
  it('grows a card body by what the table scrolling inside it hides', () => {
    document.body.innerHTML =
      // overflow-y, not the shorthand: happy-dom does not expand it, a browser does.
      '<div id="r"><div data-report-body style="height: 300px"><div class="table" style="overflow-y: auto"></div></div></div>'
    const body = document.querySelector<HTMLElement>('[data-report-body]')!
    const table = document.querySelector<HTMLElement>('.table')!
    // As a flex layout would: the body is as tall as its style says, and the table gets what the body gains.
    const bodyHeight = () => Number.parseFloat(body.style.height)
    Object.defineProperty(body, 'scrollHeight', { configurable: true, get: bodyHeight })
    Object.defineProperty(body, 'clientHeight', { configurable: true, get: bodyHeight })
    body.getBoundingClientRect = () => ({ height: bodyHeight() }) as DOMRect
    Object.defineProperty(table, 'scrollHeight', { configurable: true, get: () => 260 })
    Object.defineProperty(table, 'clientHeight', { configurable: true, get: () => 200 + (bodyHeight() - 300) })

    expect(verticalOverflow(body)).toBe(60)
    fitReport(document.getElementById('r')!)

    expect(body.style.height).toBe('360px')
    expect(verticalOverflow(body)).toBe(0)
  })

  it('turns every scroll box off, so the copy draws no scrollbar for a fraction of a pixel', () => {
    document.body.innerHTML =
      '<div id="r"><div data-report-body><div class="a" style="overflow-y: auto"></div><div class="b" style="overflow: hidden"></div></div></div>'
    measured(document.querySelector<HTMLElement>('[data-report-body]')!, { scrollHeight: 100, clientHeight: 100, height: 100 })

    fitReport(document.getElementById('r')!)

    expect(document.querySelector<HTMLElement>('.a')!.style.overflow).toBe('visible')
    // Clipping is left alone: it draws no scrollbar, and a rounded card or a fill bar needs it.
    expect(document.querySelector<HTMLElement>('.b')!.style.overflow).toBe('hidden')
  })

  it('leaves a body alone when nothing in it overflows', () => {
    document.body.innerHTML = '<div id="r"><div data-report-body style="height: 400px"></div></div>'
    measured(document.querySelector<HTMLElement>('[data-report-body]')!, { scrollHeight: 400, clientHeight: 400, height: 400 })

    fitReport(document.getElementById('r')!)

    expect(document.querySelector<HTMLElement>('[data-report-body]')!.style.height).toBe('400px')
  })

  /** A card whose table scrolls sideways in a box `clientWidth` wide, holding `scrollWidth` of table. */
  function wideTable(scrollWidth: number, clientWidth: number) {
    document.body.innerHTML =
      '<div id="r"><div data-report-body><div class="box" style="overflow-x: auto"><table><tr>' +
      '<td class="day" style="white-space: nowrap">۱۴ مهر ۱۴۰۵ (<bdi style="white-space: nowrap">2026-10-06</bdi>)</td>' +
      '<td class="file">SQM_252.csv.gz</td>' +
      '</tr></table></div></div></div>'
    const box = document.querySelector<HTMLElement>('.box')!
    Object.defineProperty(box, 'scrollWidth', { configurable: true, get: () => scrollWidth })
    Object.defineProperty(box, 'clientWidth', { configurable: true, get: () => clientWidth })
    measured(document.querySelector<HTMLElement>('[data-report-body]')!, { scrollHeight: 100, clientHeight: 100, height: 100 })
    fitReport(document.getElementById('r')!)
    return { day: document.querySelector<HTMLElement>('.day')!, gregorian: document.querySelector<HTMLElement>('bdi')! }
  }

  it('lets a table too wide for its card wrap its cells, and keeps whole what must stay whole', () => {
    // A Persian export: each date carries its Gregorian one, and the recent imports' table was 160 px past its card.
    const { day, gregorian } = wideTable(720, 560)

    expect(day.style.whiteSpace).toBe('normal')
    // At a line's end a Gregorian date would part at its hyphens, "2026-" and "10-06": it keeps its own rule.
    expect(gregorian.style.whiteSpace).toBe('nowrap')
  })

  it('leaves the cells of a table that fits on one line each, as the page draws them', () => {
    const { day } = wideTable(560, 560)

    expect(day.style.whiteSpace).toBe('nowrap')
  })
})

describe('cutting an image into pages', () => {
  it('reads the rows from where the cards really are, a row as tall as its tallest card', () => {
    document.body.innerHTML =
      '<div id="r"><section data-widget-id="a"></section><section data-widget-id="b"></section><section data-widget-id="c"></section></div>'
    measured(document.querySelector<HTMLElement>('[data-widget-id="a"]')!, { top: 0, height: 300 })
    measured(document.querySelector<HTMLElement>('[data-widget-id="b"]')!, { top: 0, height: 520 })
    measured(document.querySelector<HTMLElement>('[data-widget-id="c"]')!, { top: 536, height: 200 })

    expect(measureRows(document.getElementById('r')!)).toEqual([
      { ids: ['a', 'b'], height: 520 },
      { ids: ['c'], height: 200 },
    ])
  })

  it('starts a page before a row that would take it past the limit, never splitting a row', () => {
    const rows = [
      { ids: ['a'], height: 3000 },
      { ids: ['b', 'c'], height: 3000 },
      { ids: ['d'], height: 3000 },
      { ids: ['e'], height: 9000 },
    ]

    expect(splitRows(rows, 200, 16, 7000)).toEqual([['a', 'b', 'c'], ['d'], ['e']])
  })

  it('keeps a short report on one page', () => {
    expect(splitRows([{ ids: ['a'], height: 400 }, { ids: ['b'], height: 400 }], 200, 16, 7000)).toEqual([['a', 'b']])
  })
})

describe('what a CSV download says it held', () => {
  it('never claims a file per widget when some were left out', () => {
    expect(csvMessage(3, 2, 3)).toBe('A ZIP with 2 CSV files for 3 widgets was downloaded; about.txt says which were left out and why.')
    expect(csvMessage(3, 3, 3)).toBe('A ZIP with one CSV per widget was downloaded; about.txt says what each file is.')
    expect(csvMessage(1, 1, 1)).toBe('The CSV was downloaded.')
  })
})
