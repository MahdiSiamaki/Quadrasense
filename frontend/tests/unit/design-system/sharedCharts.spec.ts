import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { DailyChange, DailyChurn, VendorMovementRow, VendorRanking } from '@/api/dashboard'
import BarChart from '@/design-system/BarChart.vue'
import ChangeTimeSeries from '@/design-system/ChangeTimeSeries.vue'
import ChurnTimeSeries from '@/design-system/ChurnTimeSeries.vue'
import VendorMovementChart from '@/design-system/VendorMovementChart.vue'
import { i18n } from '@/i18n'
import { feedQualityTooltip } from '@/lib/feed-quality-bands'
import { formatPercent, formatPercentPlain, formatSignedPercent } from '@/lib/format'

/*
  The shared charts in both languages. A chart is a canvas, so what it was asked to draw is what is read here: the
  option it handed ECharts. A ranked bar starts where the page does; time, and a scale with a sign, run left to right
  in both languages (docs/architecture/22-internationalization.md).
*/

const drawn = vi.hoisted(() => ({ option: null as any, click: null as null | ((p: { name: string }) => void) }))

vi.mock('echarts/core', () => ({
  use: () => {},
  init: () => ({
    setOption: (option: unknown) => {
      drawn.option = option
    },
    on: (event: string, handler: (p: { name: string }) => void) => {
      if (event === 'click') drawn.click = handler
    },
    getZr: () => ({ on: () => {} }),
    resize: () => {},
    dispose: () => {},
  }),
}))

beforeEach(() => {
  i18n.global.locale.value = 'en'
  drawn.option = null
})

afterEach(() => {
  i18n.global.locale.value = 'en'
})

const persian = () => {
  i18n.global.locale.value = 'fa'
}

const read = (text: string) => text.replace(/[⁦-⁩]/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

describe('ranked bars', () => {
  const data = [
    { key: 'Galaxy S24+', count: 3000, percent: 75 },
    { key: '(unknown TAC)', count: 1, percent: 0.001 },
  ]
  function bars(props: Partial<InstanceType<typeof BarChart>['$props']> = {}) {
    const w = mount(BarChart, { props: { data, ...props } })
    return { w, option: drawn.option }
  }
  const tooltip = (option: any, index = 0) => option.tooltip.formatter({ name: data[index]!.key, value: data[index]!.count, dataIndex: index })

  it('start from the left in English, their names beside them', () => {
    const { option } = bars()
    expect(option.xAxis.inverse).toBe(false)
    expect(option.yAxis.position).toBe('left')
    expect(option.grid).toMatchObject({ left: 8, right: 56, top: 8, bottom: 8 })
    expect(option.series[0].label.position).toBe('right')
    expect(option.series[0].itemStyle.borderRadius).toEqual([0, 3, 3, 0])
    expect(option.yAxis.data.map(option.yAxis.axisLabel.formatter)).toEqual(['Galaxy S24+', '(unknown TAC)'])
    expect(tooltip(option)).toBe('<bdi>Galaxy S24+</bdi><br/><strong>3,000</strong> bindings (75.00%)')
  })

  it('and from the right in Persian', () => {
    persian()
    const { option } = bars({ showPercent: true })
    expect(option.xAxis.inverse).toBe(true)
    expect(option.yAxis.position).toBe('right')
    expect(option.grid).toMatchObject({ left: 104, right: 8, top: 8, bottom: 8 })
    expect(option.series[0].label.position).toBe('left')
    expect(option.series[0].itemStyle.borderRadius).toEqual([3, 0, 0, 3])
    expect(tooltip(option)).toBe('<bdi>Galaxy S24+</bdi><br/><strong>۳٬۰۰۰</strong> پیوند (۷۵٫۰۰٪)')
  })

  it('name a group with no value in the language, and isolate a stored name', () => {
    persian()
    const { option } = bars()
    expect(option.yAxis.data.map(option.yAxis.axisLabel.formatter)).toEqual(['⁨Galaxy S24+⁩', '⁨(کد TAC ناشناس)⁩'])
  })

  it('never say a share above zero is nothing', () => {
    expect(tooltip(bars().option, 1)).toContain('(<0.01%)')
  })

  it('report the key of a bar, whatever the axis calls it', () => {
    persian()
    const { w } = bars()
    drawn.click!({ name: '(unknown TAC)' })
    expect(w.emitted('select')).toEqual([['(unknown TAC)']])
  })

  it('standing on their end are not turned: their axis is not read along', () => {
    persian()
    const { option } = bars({ horizontal: false })
    expect(option.xAxis.inverse).toBeUndefined()
    expect(option.grid.right).toBe(56)
    expect(option.series[0].label.position).toBe('top')
    expect(option.series[0].itemStyle.borderRadius).toEqual([3, 3, 0, 0])
  })

  it('give way on a phone to their names and figures, which were cut off at a quarter of the width', () => {
    expect(bars().option.grid.outerBoundsClampWidth).toBe(24)
  })

  it('keep the unit they are given', () => {
    expect(tooltip(bars({ unit: 'SIMs' }).option)).toContain('</strong> SIMs (')
  })
})

describe('the daily change', () => {
  const data = [
    { date: '2026-02-27', added: 5, removed: 2, net: 3, cumulative: 100, activeBindings: 100, redundantAdds: 2, orphanRemoves: 1, ineffective: 3 },
    { date: '2026-03-01', added: 1, removed: 4, net: -3, cumulative: 97, activeBindings: null, redundantAdds: null, orphanRemoves: null, ineffective: null },
  ] as DailyChange[]
  function change() {
    mount(ChangeTimeSeries, { props: { data } })
    return drawn.option
  }
  const tooltip = (option: any, dataIndex: number) => read(option.tooltip.formatter([{ dataIndex }]))

  it('names its series, axes and tooltip in English, its legend at the right', () => {
    const option = change()
    expect(option.series.map((s: any) => s.name)).toEqual(['Added', 'Removed', 'Net', 'No change'])
    expect(option.yAxis.map((a: any) => a.name)).toEqual(['events'])
    expect(option.series.map((s: any) => s.data)).toEqual([[5, null, 1], [-2, null, -4], [3, null, -3], [3, null, null]])
    expect(tooltip(option, 2)).toContain('Awaiting verification')
    expect(option.legend).toMatchObject({ top: 0, right: 0 })
    expect(option.legend.data).toBeUndefined()
    expect(tooltip(option, 0)).toBe(
      '<strong>Feb 27, 2026</strong><br/>added 5<br/>removed 2<br/>net <strong>+3</strong><br/>No change 3<br/>Adds while active 2<br/>Removals while inactive 1',
    )
    expect(tooltip(option, 1)).toBe('<strong>Feb 28, 2026</strong><br/>not delivered - no data')
  })

  it('and in Persian, the legend at the left and read from the right, the axis of time unturned', () => {
    persian()
    const option = change()
    expect(option.series.map((s: any) => s.name)).toEqual(['اضافه‌شده', 'حذف‌شده', 'خالص', 'بی‌اثر'])
    expect(option.yAxis.map((a: any) => a.name)).toEqual(['رویدادها'])
    expect(option.legend).toMatchObject({ top: 0, left: 0, align: 'right', data: ['بی‌اثر', 'خالص', 'حذف‌شده', 'اضافه‌شده'] })
    expect(option.legend.right).toBeUndefined()
    expect(option.xAxis.inverse).toBeUndefined()
    expect(tooltip(option, 0)).toMatch(/اضافه‌شده ۵<br\/>حذف‌شده ۲<br\/>خالص <strong>‎?\+۳<\/strong><br\/>بی‌اثر ۳<br\/>افزودن پیوند فعال ۲<br\/>حذف پیوند غیرفعال ۱$/)
    expect(tooltip(option, 1)).toMatch(/تحویل نشده؛ داده‌ای نیست$/)
  })
})

describe('SIM and handset changes', () => {
  const data = [
    { date: '2026-02-27', simChanges: 5, deviceChanges: 50 },
    { date: '2026-03-01', simChanges: 6, deviceChanges: 60 },
  ] as DailyChurn[]
  function churn() {
    mount(ChurnTimeSeries, { props: { data } })
    return drawn.option
  }
  const tooltip = (option: any, dataIndex: number) => read(option.tooltip.formatter([{ dataIndex }]))

  it('are named in English', () => {
    const option = churn()
    expect(option.series.map((s: any) => s.name)).toEqual(['Handset changes', 'SIM changes'])
    expect(option.legend).toMatchObject({ top: 0, right: 0 })
    expect(tooltip(option, 0)).toBe('<strong>Feb 27, 2026</strong><br/>SIM changes 5<br/>Handset changes 50')
    expect(tooltip(option, 1)).toBe('<strong>Feb 28, 2026</strong><br/>not delivered - no data')
  })

  it('and in Persian', () => {
    persian()
    const option = churn()
    expect(option.series.map((s: any) => s.name)).toEqual(['تعویض گوشی', 'تعویض سیم‌کارت'])
    expect(option.legend).toMatchObject({ left: 0, align: 'right', data: ['تعویض سیم‌کارت', 'تعویض گوشی'] })
    expect(tooltip(option, 0)).toMatch(/تعویض سیم‌کارت ۵<br\/>تعویض گوشی ۵۰$/)
    expect(tooltip(option, 1)).toMatch(/تحویل نشده؛ داده‌ای نیست$/)
  })
})

it('a day the feed looked wrong says so in either language, its reason kept in its own order', () => {
  const flagged = new Map([['2026-02-27', 'a quarter of IMEIs shifted']])
  expect(feedQualityTooltip('2026-02-27', flagged)).toBe(
    '<br/><em>Feed looked wrong this day: <bdi>a quarter of IMEIs shifted</bdi>. Figures may be distorted.</em>',
  )
  expect(feedQualityTooltip('2026-02-28', flagged)).toBe('')
  persian()
  expect(feedQualityTooltip('2026-02-27', flagged)).toBe(
    '<br/><em>داده این روز نادرست به نظر می‌رسید: <bdi>a quarter of IMEIs shifted</bdi>. ممکن است ارقام مخدوش باشند.</em>',
  )
})

describe('vendor movement', () => {
  const row = (more: Partial<VendorMovementRow>): VendorMovementRow =>
    ({
      vendor: 'Samsung',
      added: 12_000,
      removed: 9_000,
      net: 3_000,
      population: 50_000,
      populationAtStart: 40_000,
      populationChange: 10_000,
      populationChangePercent: 25,
      vsNetworkPoints: 2.34,
      netPercentOfPopulation: 6,
      sharePercent: 39.5,
      ...more,
    }) as VendorMovementRow
  const fell = row({ vendor: 'Nokia', net: -3_000, vsNetworkPoints: -1.2, netPercentOfPopulation: -6 })

  function movement(ranking: VendorRanking, rows = [row({}), fell], normalised = false) {
    const w = mount(VendorMovementChart, { props: { rows, ranking, normalised, networkChangePercent: 10 } })
    return w.findAll('[title]').map((line) => ({
      title: read(line.attributes('title')!),
      label: read(line.findAll('span').at(-1)!.text()),
      bar: line.findAll('span[style*="width"]').at(0)!.attributes('style')!,
      name: line.find('span').classes(),
    }))
  }

  it('says each measure in English', () => {
    expect(movement('share')[0]).toMatchObject({ title: 'Samsung: 50,000 active bindings, 39.50% of the network', label: '39.50%' })
    expect(movement('growth')[0]).toMatchObject({ title: "Samsung: 40,000 → 50,000 (25.00%), against the network's 10.00%", label: '+2.3 pts' })
    expect(movement('growth', [row({ populationChangePercent: null, vsNetworkPoints: null, populationAtStart: 0 })])[0]).toMatchObject({
      title: 'Samsung: 0 → 50,000 (none at the start, so no percentage change)',
      label: 'new',
    })
    expect(movement('movement')[1]).toMatchObject({ title: 'Nokia: added 12,000, removed 9,000', label: '-3,000' })
    expect(movement('movement', undefined, true)[0]).toMatchObject({
      title: 'Samsung: net +3,000 events against 50,000 bindings (added 12K, removed 9K)',
      label: '+6.00%',
    })
  })

  it('and in Persian', () => {
    persian()
    expect(movement('share')[0]).toMatchObject({ title: 'Samsung: ۵۰٬۰۰۰ پیوند فعال، ۳۹٫۵۰٪ از شبکه', label: '۳۹٫۵۰٪' })
    const growth = movement('growth')[0]!
    expect(growth.title).toBe('Samsung: از ۴۰٬۰۰۰ به ۵۰٬۰۰۰ (۲۵٫۰۰٪)، در برابر ۱۰٫۰۰٪ در کل شبکه')
    expect(growth.label.replace('‎', '')).toBe('+۲٫۳ واحد درصد')
    expect(movement('growth', [row({ vsNetworkPoints: null, populationChangePercent: null })])[0]!.label).toBe('جدید')
    expect(movement('movement')[0]!.title).toBe('Samsung: اضافه‌شده ۱۲٬۰۰۰، حذف‌شده ۹٬۰۰۰')
    expect(movement('movement', undefined, true)[0]!.label.replace('‎', '')).toBe('+۶٫۰۰٪')
  })

  it('starts a ranked bar where the page does, and keeps less than zero on the left', () => {
    expect(movement('share').map((line) => line.bar)).toEqual([
      expect.stringContaining('inset-inline-start: 0%'),
      expect.stringContaining('inset-inline-start: 0%'),
    ])
    const diverging = movement('movement').map((line) => line.bar)
    expect(diverging[0]).toContain('left: 50%')
    expect(diverging[1]).toContain('left: 0%')
    expect(diverging.join()).not.toContain('inset-inline')
  })
})

describe('percentages', () => {
  it('are rounded and nothing more, or never show a share above zero as nothing', () => {
    expect([formatPercentPlain(0.001, 2), formatPercent(0.001, 2)]).toEqual(['0.00%', '<0.01%'])
    expect([formatPercentPlain(12.345, 1), formatPercent(12.345, 1)]).toEqual(['12.3%', '12.3%'])
    expect([formatSignedPercent(9.3, 2), formatSignedPercent(-9.3, 2), formatSignedPercent(0, 2)]).toEqual(['+9.30%', '-9.30%', '0.00%'])
  })

  it('in Persian take its digits and its percent sign', () => {
    persian()
    expect([formatPercentPlain(0.001, 2), formatPercent(0.001, 2)]).toEqual(['۰٫۰۰٪', '<۰٫۰۱٪'])
    expect(formatSignedPercent(9.3, 2).replace('‎', '')).toBe('+۹٫۳۰٪')
    expect(formatSignedPercent(-9.3, 2).replace('‎', '')).toBe('−۹٫۳۰٪')
  })
})
