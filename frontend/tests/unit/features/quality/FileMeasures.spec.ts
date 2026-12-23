import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { FileMeasures } from '@/api/quality'
import { setLanguage } from '@/i18n'

/*
  Each file against the files before it (IM-19): rows, SIM changes and handset changes, over the range a day usually falls
  in. A day without a file is a gap, the first files have nothing to be compared with, and a day outside its range is
  marked whichever side it is on.
*/
type Option = { series: { id?: string; data: (number | null)[] }[]; xAxis: { data: string[] }; tooltip: { formatter: (p: { dataIndex: number }[]) => string } }
const drawn: Option[] = []
vi.mock('echarts/core', () => ({
  use: () => {},
  init: () => ({
    setOption: (option: Option) => drawn.push(option), on: () => {}, off: () => {}, getZr: () => ({ on: () => {}, off: () => {} }), resize: () => {}, dispose: () => {},
    dispatchAction: () => {}, getOption: () => ({}), isDisposed: () => false, getWidth: () => 600, getHeight: () => 300,
  }),
}))
const day = (date: string, value: number, usual: number | null, flagged = false) =>
  ({ date, value, usual, low: usual === null ? null : usual - 100, high: usual === null ? null : usual + 100, flagged })
const measures: FileMeasures = {
  files: 28,
  measures: [
    { measure: 'rows', days: [day('2026-02-01', 1_000, null), day('2026-02-02', 1_050, 1_000), day('2026-02-04', 300, 1_020, true), day('2026-02-05', 9_000, 1_020, true)] },
    { measure: 'simChanges', days: [day('2026-02-01', 40, null)] },
    { measure: 'handsetChanges', days: [] },
  ],
}
const data = ref<FileMeasures | undefined>(measures)
vi.mock('@/api/quality', async (original) => ({
  ...(await original<object>()),
  useFileMeasures: () => ({ data, isPending: ref(false), isError: ref(false), error: ref(null), refetch: vi.fn() }),
}))
const { default: FileMeasuresCard } = await import('@/features/quality/FileMeasuresCard.vue')

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 })
})
afterAll(() => {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight
})
beforeEach(() => { drawn.length = 0 })
afterEach(() => setLanguage('en'))

const draw = async () => {
  const card = mount(FileMeasuresCard, { global: { stubs: { NotesButton: true } } })
  await flushPromises()
  return card
}
const line = (id: string) => drawn.at(-1)!.series.find((s) => s.id === id)!.data
const tooltip = (date: string) => drawn.at(-1)!.tooltip.formatter([{ dataIndex: drawn.at(-1)!.xAxis.data.indexOf(date) }]).replace(/<[^>]+>|&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

describe('each file against the files before it', () => {
  it('draws the usual range under the line, leaves a gap for a day with no file, and marks both sides', async () => {
    await draw()
    expect(drawn.at(-1)!.xAxis.data).toEqual(['2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05'])
    expect(line('value')).toEqual([1_000, 1_050, null, 300, 9_000])
    expect(line('low')).toEqual([null, 900, null, 920, 920])
    expect(line('range')).toEqual([null, 200, null, 200, 200])
    expect(line('outside')).toEqual([null, null, null, 300, 9_000])
  })

  it('says of each day what is usual, that there is too little to compare, or that no file came', async () => {
    await draw()
    expect(tooltip('2026-02-02')).toBe('Feb 2, 2026 Rows in the file 1,050 Usual 1,000, range 900 to 1,100')
    expect(tooltip('2026-02-01')).toContain('Too few files before it to compare')
    expect(tooltip('2026-02-04')).toContain('300 flagged Usual 1,020')
    expect(tooltip('2026-02-03')).toContain('not delivered')
  })

  it('counts the flagged days of the measure on screen, and says when none is measured', async () => {
    const card = await draw()
    expect(card.text()).toContain('Usual is the middle value of the 28 files before it.')
    expect(card.text()).toContain('2 of 4 days are flagged.')
    const choose = (label: string) => card.findAll('button, [role=radio]').find((b) => b.text() === label)!.trigger('click')
    await choose('SIM changes')
    await flushPromises()
    expect(card.text()).toContain('0 of 1 days are flagged.')
    await choose('Handset changes')
    await flushPromises()
    expect(card.text()).toContain('No file is measured yet.')
  })
})
