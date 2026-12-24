/**
 * Notes on the days of a chart (NF-17): a thin line with a flag on the day, and its words in the tooltip.
 *
 * One list for the whole product, loaded once by the shell and read by every chart from here, so a
 * chart needs no request of its own and one drawn outside the shell simply has no marks. An exported
 * image has none either: nobody can point at a picture to read them.
 */
import { computed, shallowRef } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { MarkLineComponent } from 'echarts/components'
import type { ChartNote } from '@/api/notes'
import { i18n } from '@/i18n'
import { chartColor } from '@/lib/chart-colors'

echarts.use([LineChart, MarkLineComponent])

const FLAG = 'path://M0 0h9l-2.6 3.5L9 7H1.2v8H0z'

const notes = shallowRef<readonly ChartNote[]>([])

/** What the shell read. */
export function setChartNotes(list: readonly ChartNote[]) {
  notes.value = list
}

/** A note in the reader's words: a person's as written, the product's from its facts. */
export function noteWords(note: ChartNote): string {
  return note.kind === 'person' ? (note.text ?? '') : i18n.global.t(`notes.system.${note.kind}`, { version: note.facts.version ?? '' })
}

/** The words of each noted day, in the reader's language. */
export const notesByDay = computed<ReadonlyMap<string, readonly string[]>>(() => {
  const days = new Map<string, string[]>()
  for (const note of notes.value) days.set(note.day, [...(days.get(note.day) ?? []), noteWords(note)])
  return days
})

/** The notes a chart's own places carry: `place` says which place a day belongs to, or null when it has none. */
export function notesAt<K>(place: (day: string) => K | null | undefined): Map<K, string[]> {
  const places = new Map<K, string[]>()
  for (const [day, words] of notesByDay.value) {
    const at = place(day)
    if (at !== null && at !== undefined) places.set(at, [...(places.get(at) ?? []), ...words])
  }
  return places
}

/** The marks, as a series of their own: hiding a line in the legend leaves them in place. */
export function noteMarks(places: Iterable<string | number>): Record<string, unknown>[] {
  const data = [...places].map((xAxis) => ({ xAxis }))
  if (!data.length) return []
  const color = chartColor('--c-text-secondary')
  return [{
    id: 'notes',
    type: 'line',
    data: [],
    silent: true,
    markLine: {
      silent: true,
      animation: false,
      symbol: ['none', FLAG],
      symbolSize: [9, 15],
      symbolRotate: 0,
      symbolOffset: [4, 7],
      itemStyle: { color },
      lineStyle: { color, type: 'solid', width: 1, opacity: 0.55 },
      label: { show: false },
      data,
    },
  }]
}

/** The tooltip's line for a noted place, or nothing. A note is a person's text: escaped, never markup. */
export function noteTooltip(words: readonly string[] | undefined): string {
  return (words ?? [])
    .map((text) => `<br/><span style="color: var(--c-text-secondary)">⚑</span> <bdi>${echarts.format.encodeHTML(text)}</bdi>`)
    .join('')
}
