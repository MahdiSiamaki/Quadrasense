import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { PlanningTrendPoint } from '@/api/planning'
import { formatCompact, formatDate, formatDateTimeBoth, formatFull, formatSequenceBoth } from '@/lib/format'
import { setLanguage } from '@/i18n'

/*
  The planning page shows the server's classes and says what the data cannot answer. Nothing here is
  classed by the page: the API module is mocked and the page is checked for what it puts on screen,
  and for what it holds back from someone who may not look up numbers.
*/
const held = new Set<string>()

// Read the actual options sent by the page. The second (per-model) chart has no rows in this fixture.
const drawn = vi.hoisted(() => ({ option: null as any }))
vi.mock('echarts/core', () => ({
  use: () => {},
  format: { getTextRect: () => ({ width: 60, height: 11 }), encodeHTML: (s: string) => s },
  init: () => ({
    getWidth: () => 540,
    convertToPixel: () => 280,
    setOption: (option: any) => {
      if (option.xAxis?.data.length) drawn.option = option
    },
    resize: () => {},
    dispose: () => {},
  }),
}))

vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...original, useAuth: () => ({ can: (p: string) => held.has(p) }) }
})

vi.mock('vue-router', async importOriginal => ({
  ...await importOriginal<typeof import('vue-router')>(),
  useRoute: () => ({ query: { tab: 'sunset' } }),
  useRouter: () => ({ replace: vi.fn() }),
  RouterLink: { template: '<a><slot /></a>' },
}))

const run = { runId: 1790000000000, asOfSequence: 246, asOfDate: '2026-10-10', publishedAt: '2026-10-27T05:00:00Z', hasNumbers: true, hasModelIndex: false, method: 1 }

const sunset = {
  run,
  filtered: false,
  totalNumbers: 1000,
  classes: [
    { class: 'ready-lte', label: 'Ready: LTE or 5G', numbers: 700, bindings: 900, handsets: 800, sharePercent: 70 },
    { class: 'ready-lpwan', label: 'Ready: LTE-M / NB-IoT only', numbers: 10, bindings: 10, handsets: 10, sharePercent: 1 },
    { class: 'exposed', label: 'Exposed: 2G/3G only', numbers: 190, bindings: 200, handsets: 195, sharePercent: 19 },
    { class: 'not-assessable', label: 'Not assessable', numbers: 100, bindings: 120, handsets: 90, sharePercent: 10 },
  ],
  notAssessable: [{ class: 'unknown-device', label: 'An unknown device (000000 or malformed IMEI)', numbers: 100, bindings: 120, handsets: 0, sharePercent: 10 }],
  exposedGsmOnly: 40,
  exposedIot: 12,
  paired: 3,
  trend: [],
  modelTrend: [],
  noData: [{ topic: 'VoLTE', reason: 'The GSMA catalogue has no VoLTE field.' }],
}

const query = <T>(value: T) => ({ data: ref(value), isPending: ref(false), isError: ref(false), error: ref(null), refetch: vi.fn() })
const published = ref([run])
const trend = ref<PlanningTrendPoint[]>([])

vi.mock('@/api/planning', () => ({
  usePlanningStatus: () =>
    query({ deployed: true, runs: published, running: null, stale: null, catalogue: { tacVersionId: 1595, parserVersion: 1, models: 271830, unparsedModels: 709, volteMentions: 2 } }),
  useSunset: (selected: () => number) => ({
    ...query(sunset),
    data: computed(() => ({
      ...sunset,
      trend: trend.value,
      run: published.value.find(r => r.runId === selected()),
      classes: sunset.classes.map(c => ({ ...c, numbers: c.numbers + (selected() - run.runId) })),
    })),
  }),
  useEsim: () => query(null),
  useIot: () => query(null),
}))

const { default: PlanningPage } = await import('@/features/planning/PlanningPage.vue')

function render(withChart = false) {
  // The notes on the chart's days and the allowance for identifiers are read by their own parts; here they stay unread.
  vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}))
  return mount(PlanningPage, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]],
      stubs: { PlanningBreakdown: true, PlanningNumbers: true, PlanningTrendChart: !withChart },
    },
  })
}

beforeEach(() => {
  held.clear()
  drawn.option = null
  trend.value = []
  published.value = [run]
  setLanguage('en')
})

describe('the planning page', () => {
  // The header's tabs are links (W5), so there is no tab panel: the notice (W7's shared Notice) is the first line of the
  // figures, under the filters.
  const OLDER_DELIVERY = 'section > [role="status"]'
  const october = { ...run, runId: run.runId + 1, asOfSequence: 247, asOfDate: '2026-10-31', publishedAt: '2026-11-06T04:27:28.725Z' }
  const revised = { ...october, runId: run.runId + 2, publishedAt: '2026-11-28T06:35:09Z' }

  const point = (day: typeof run, method: number, numbers: number, key = 'exposed') => ({
    asOfSequence: day.asOfSequence, asOfDate: day.asOfDate, class: key, numbers, bindings: numbers, method,
  })

  it('draws a separate line per method, including a zero only where the method counted that delivery', () => {
    published.value = [{ ...revised, method: 2 }, october, run]
    trend.value = [point(run, 1, 21), point(october, 1, 17), point(october, 2, 32), point(october, 2, 9, 'ready-lte')]
    const page = render(true)
    const { series, tooltip } = drawn.option
    const lines = series.filter((s: any) => s.name === 'Exposed: 2G/3G only')
    expect(lines.map((s: any) => s.data)).toEqual([[null, 32], [21, 17]])
    expect(lines[1].itemStyle.borderWidth).toBe(1.5)
    expect(lines[1].itemStyle.borderColor).toBe(lines[0].itemStyle.color)
    expect(series.filter((s: any) => s.name === 'Ready: LTE or 5G').map((s: any) => s.data)).toEqual([[null, 9], [0, 0]])
    expect(series.at(-1).markLine.data).toEqual([{ xAxis: 1 }])
    expect(tooltip.formatter([{ dataIndex: 0 }])).toContain('Older counting method')
    expect(tooltip.formatter([{ dataIndex: 1 }])).toContain('17 by the older method')
    page.unmount()
  })

  it.each(['en', 'fa'] as const)('measures the rise in %s and omits the change when only one method remains', async language => {
    setLanguage(language)
    published.value = [{ ...revised, method: 2 }, october, run]
    trend.value = [point(run, 1, 12), point(october, 1, 60), point(october, 2, 85)]
    const page = render(true)
    const chart = page.getComponent({ name: 'PlanningTrendChart' })
    const note = () => chart.get('p').text()
    expect(note()).toContain(formatCompact(25))
    expect(note()).toContain(language === 'en' ? 'Exposed: 2G/3G only' : 'در معرض قطع، فقط 2G یا 3G')
    trend.value = [point(run, 1, 12), point(october, 1, 60), point(october, 2, 107)]
    await flushPromises()
    expect(note()).toContain(formatCompact(47))
    await page.get('select').setValue(String(run.runId))
    expect(page.get(OLDER_DELIVERY).text()).toContain(formatDate(october.asOfDate))

    published.value = [october, run]
    trend.value = [point(run, 1, 12), point(october, 1, 60)]
    await flushPromises()
    expect(page.find(OLDER_DELIVERY).exists()).toBe(false)
    expect(chart.find('p').exists()).toBe(false)
    expect(drawn.option.series).toHaveLength(4)
    for (const line of drawn.option.series) {
      expect(line.markLine).toBeUndefined()
      expect(line.itemStyle.borderWidth).toBeUndefined()
    }
    page.unmount()
  })

  it('marks each change and makes no estimate when the last two methods counted different deliveries', async () => {
    const next = { ...revised, runId: run.runId + 3, asOfSequence: 248, asOfDate: '2026-11-18', method: 3 }
    published.value = [next, { ...revised, method: 2 }, october, run]
    trend.value = [point(run, 1, 14), point(october, 1, 10), point(october, 2, 18), point(next, 3, 43)]
    const page = render(true)
    expect(drawn.option.series.flatMap((s: any) => s.markLine?.data ?? [])).toEqual([{ xAxis: 2 }, { xAxis: 1 }])
    expect(page.text()).toContain('Compare only deliveries on the same side of the mark.')
    expect(page.text()).not.toContain('more numbers in')
    await page.get('select').setValue(String(run.runId))
    expect(page.get(OLDER_DELIVERY).text()).toContain(formatDate(october.asOfDate))
    page.unmount()
  })

  it('opens the newest run and lists each delivery once in descending order', async () => {
    published.value = [revised, october, run]
    const page = render()
    const list = page.get('select')
    expect(list.findAll('option').map(o => o.text())).toEqual(['Oct 31', 'Oct 10'])
    expect(list.element.value).toBe(String(revised.runId))
    expect(page.get('button[aria-pressed] p.tabular').text()).toBe('702')
    await list.setValue(String(run.runId))
    expect(page.get('button[aria-pressed] p.tabular').text()).toBe('700')
  })

  it.each(['en', 'fa'] as const)('keeps the displayed run and names its publication time in %s until another is chosen', async (language) => {
    setLanguage(language)
    published.value = [october, run]
    const page = render()
    const list = page.get('select')
    const figure = () => page.get('button[aria-pressed] p.tabular').text()
    expect(figure()).toBe(formatFull(701))

    published.value = [revised, october, run]
    await flushPromises()
    const delivery = formatSequenceBoth(october.asOfSequence, october.asOfDate)
    const time = formatDateTimeBoth(october.publishedAt)
    expect(list.element.value).toBe(String(october.runId))
    expect(figure()).toBe(formatFull(701))
    expect(list.element.selectedOptions[0]?.text).toBe(
      language === 'en' ? `${delivery}, published ${time}` : `${delivery}، منتشرشده در ${time}`,
    )
    await list.setValue(String(revised.runId))
    expect(list.element.value).toBe(String(revised.runId))
    expect(figure()).toBe(formatFull(702))
    expect(list.findAll('option').map(o => o.element.value)).toEqual([String(revised.runId), String(run.runId)])
  })

  it('shows each class as a share of the stated denominator', async () => {
    held.add('planning.view')
    const page = render()
    await flushPromises()

    const text = page.text()
    expect(text).toContain('Exposed: 2G/3G only')
    expect(text).toContain('190')
    expect(text).toContain('19.0% of numbers')
    expect(text).toContain('GSM (2G) only')
  })

  it('says VoLTE has no data rather than showing a number for it', async () => {
    held.add('planning.view')
    const text = render().text()

    expect(text).toContain('VoLTE: no data')
  })

  it('holds the numbers back from someone who may not look them up', async () => {
    held.add('planning.view')
    const without = render()
    expect(without.findComponent({ name: 'PlanningNumbers' }).exists()).toBe(false)

    held.add('lookup.subscriber')
    const withLookup = render()
    expect(withLookup.findComponent({ name: 'PlanningNumbers' }).exists()).toBe(true)
  })
})
