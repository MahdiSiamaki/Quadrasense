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

/**
 * Wrap before reversing each Persian line. Reversing the entire legend first puts the
 * last class at the top. One ECharts legend per row also lets the plot clear every row.
 */
export function legendLines(names: string[], width: number, measure: (text: string) => { width: number; height: number }) {
  const mark = 10
  const gap = 8
  const padding = 5
  const rows: { names: string[]; width: number }[] = []
  for (const name of names) {
    const size = mark + 6 + measure(name).width
    const row = rows.at(-1)
    if (row && row.width + gap + size <= width - 2 * padding) {
      row.names.push(name)
      row.width += gap + size
    } else {
      rows.push({ names: [name], width: size })
    }
  }

  const height = measure('A').height
  const widest = Math.max(0, ...rows.map((row) => row.width))
  return {
    end: padding + rows.length * height + Math.max(0, rows.length - 1) * gap,
    lines: rows.map((row, i) => {
      const place = legendPlace(row.names.map((name) => ({ name })))
      // Align the start of the shorter lines with the widest and prevent a second wrap.
      return {
        data: row.names, ...place, top: i * (height + gap), width: 2 * width,
        ['left' in place ? 'left' : 'right']: widest - row.width,
        itemWidth: mark, itemHeight: mark, itemGap: gap, padding,
      }
    }),
  }
}
