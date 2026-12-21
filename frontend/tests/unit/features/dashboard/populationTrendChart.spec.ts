import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import PopulationTrendChart from '@/features/dashboard/widgets/overview/PopulationTrendChart.vue'
import type { TrendBucket } from '@/features/dashboard/widgets/overview/populationTrend'
import { i18n } from '@/i18n'

/*
  A day with no delivered neighbour is a dot or nothing: a line needs two points. Before the population is first built
  only the latest KPI's day has a value, and the card showed an empty plot (2026-12-21); a day between two gaps had been
  hidden the same way since October. On a category axis ECharts draws a symbol only where an axis label falls unless it is
  told to draw them all, so what the chart was asked to draw is read here, as in sharedCharts.spec.ts.
*/

const drawn = vi.hoisted(() => ({ option: null as any }))

vi.mock('echarts/core', () => ({
  use: () => {},
  init: () => ({
    setOption: (option: unknown) => {
      drawn.option = option
    },
    on: () => {},
    getZr: () => ({ on: () => {} }),
    resize: () => {},
    dispose: () => {},
  }),
}))

const day = (key: string, value: number | null): TrendBucket => ({
  key,
  value,
  lastDelivered: key,
  delivered: 1,
  flaggedDays: [],
})

// A long series, as on the dashboard: with a handful of days every point has a label and the fault does not show.
const days = (values: Array<number | null>) =>
  values.map((v, i) => day(new Date(Date.UTC(2026, 0, 26 + i)).toISOString().slice(0, 10), v))

beforeEach(() => {
  i18n.global.locale.value = 'en'
  drawn.option = null
  // happy-dom lays nothing out, and the chart starts only in a box with a size.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the active population chart', () => {
  it('draws the one known day as a dot before the population is first built', () => {
    const values: Array<number | null> = Array.from({ length: 268 }, () => null)
    values[267] = 110_000_000
    mount(PopulationTrendChart, { props: { buckets: days(values), grain: 'day' } })

    const series = drawn.option.series[0]
    expect(series.data[267]).toMatchObject({ value: 110_000_000, symbol: 'circle' })
    expect(series.showAllSymbol).toBe(true)
  })

  it('draws a day between two gaps as a dot, and the rest as a line', () => {
    const values: Array<number | null> = Array.from({ length: 268 }, (_, i) => 100_000_000 + i)
    values[100] = null
    values[102] = null
    mount(PopulationTrendChart, { props: { buckets: days(values), grain: 'day' } })

    const series = drawn.option.series[0]
    expect(series.data[101]).toMatchObject({ symbol: 'circle' })
    expect(series.data[50]).toMatchObject({ symbol: 'none' })
    expect(series.showAllSymbol).toBe(true)
  })
})
