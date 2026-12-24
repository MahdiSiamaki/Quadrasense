import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { ref } from 'vue'
import { api, ApiError } from '@/api/client'
import { getWidget } from '@/features/dashboard/registry'
import { defaultConfig } from '@/features/dashboard/registry/contract'
import { DASHBOARD_CONTEXT } from '@/features/dashboard/types/widget'
import { KPI_METRIC_SPECS, metricQualifier } from '@/features/dashboard/widgets/overview/kpiMetrics'
import { setLanguage } from '@/i18n'
import { answer, BRANDS, KPI, SLOTS } from '../cardFixtures'

/*
  The planning page's figures as cards (IM-01), and phones beside handsets (NF-07). A planning run is built after a
  delivery, so every card names the day of its own run; before the first run, or for a run from before a measure, it says
  that and never draws a zero.
*/
vi.mock('@/features/planning/PlanningTrendChart.vue', () => ({ default: { name: 'PlanningTrendChart', props: ['points', 'series'], template: '<figure />' } }))

let get: ReturnType<typeof vi.spyOn<typeof api, 'get'>>
beforeEach(() => {
  get = vi.spyOn(api, 'get').mockImplementation(async (path) => answer(path) as never)
})
afterEach(() => setLanguage('en'))

async function draw(type: string, config: Record<string, unknown> = {}, { mode = 'view', data }: { mode?: 'view' | 'export'; data?: unknown } = {}) {
  const instance = { id: 'w_card0001', type, configVersion: 1, title: null, subtitle: null, config: { ...defaultConfig(type), ...config }, overrides: {}, layout: { x: 0, y: 0, w: 12, h: 8 } }
  const snapshot = mode === 'export' ? { id: instance.id, type, status: 'ok', reason: null, data, asOf: '2026-10-06', notes: [], effective: {} } : undefined
  const card = mount(getWidget(type)!.component, {
    props: { instance, lens: { countBy: 'bindings', includeUnknownDevice: false, range: 'all' }, active: true, mode, snapshot } as never,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]] as never,
      stubs: { RouterLink: RouterLinkStub },
      provide: { [DASHBOARD_CONTEXT as symbol]: { mode: ref(mode), setLensFilter: () => {}, dataThrough: ref('2026-10-06'), refreshToken: ref(0), snapshot: ref(null) } },
    },
  })
  for (let i = 0; i < 6; i++) await flushPromises()
  return card
}

describe('a planning card', () => {
  it('names the day of its run, and leads to its own tab from the page only', async () => {
    for (const [type, config, tab] of [
      ['planning.classes', { view: 'esim' }, 'esim'], ['planning.classes', { view: 'slots' }, 'slots'], ['planning.iot', {}, 'iot'],
      ['planning.lifecycle', {}, 'lifecycle'], ['planning.brands', {}, 'lifecycle'],
    ] as const) {
      const card = await draw(type, config)
      expect(card.text(), type).toContain('Planning figures of Oct 6, 2026.')
      expect(card.getComponent(RouterLinkStub).props('to')).toBe(`/planning?tab=${tab}`)
      card.unmount()
    }
    const exported = await draw('planning.brands', {}, { mode: 'export', data: { view: BRANDS } })
    expect(exported.text()).toContain('Planning figures of Oct 6, 2026.')
    expect(exported.findComponent(RouterLinkStub).exists()).toBe(false)
  })

  it('says that no run is published yet, and offers no second try at what has not failed', async () => {
    get.mockRejectedValue(new ApiError(503, { title: 'No planning run' } as never))
    const card = await draw('planning.lifecycle')
    expect(card.text()).toContain('No planning run is published yet')
    expect(card.findAll('button')).toHaveLength(0)
  })

  it('says of a run from before the measure that it was not counted, not that there is none', async () => {
    const card = await draw('planning.classes', { view: 'slots' }, { mode: 'export', data: { view: { ...SLOTS, built: false, classes: [], trend: [] } } })
    expect(card.text()).not.toMatch(/\d%/)
    expect(card.text()).toMatch(/not (built|counted) for this delivery/i)
  })

  it('draws the classes as one bar, over the deliveries, or in a table', async () => {
    const bar = await draw('planning.classes', { view: 'slots', display: 'composition' })
    expect(bar.get('[role=img]').attributes('aria-label')).toContain('Our SIM in one slot 60')
    const chart = await draw('planning.classes', { view: 'slots', display: 'chart' })
    expect((chart.getComponent({ name: 'PlanningTrendChart' }).props('series') as { label: string }[]).map((s) => s.label)).toContain('Our SIMs in both slots')
    const table = await draw('planning.classes', { view: 'slots', display: 'table' })
    expect(table.findAll('tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))[0]).toEqual(['Our SIM in one slot', '45,000,000', '60.0%'])
  })

  it('counts devices whichever way the fleet is split', async () => {
    // By the SIMs carried too: the reader's first figure is devices there, not the numbers they are on.
    for (const [split, first] of [['deviceType', '950,000'], ['exposure', '730,000'], ['simRotation', '1,000,000']] as const) {
      const card = await draw('planning.iot', { split })
      expect(card.get('thead').text(), split).toMatch(/devices/i)
      expect(card.get('tbody tr').text(), split).toContain(first)
      card.unmount()
    }
  })

  it('asks for the last whole month as such, for all months without one, and lists as many brands as it is set to', async () => {
    const asked = () => get.mock.calls.filter(([path]) => path === '/api/v1/planning/brands').at(-1)?.[1]
    const all = await draw('planning.brands', { period: 'all', limit: 2 })
    expect(asked()).toMatchObject({ month: undefined })
    expect(all.text()).toContain('Samsung')
    expect(all.text()).not.toContain('Nokia')
    await draw('planning.brands', { period: 'month' })
    expect(asked()).toMatchObject({ month: 'latest' })
  })
})

describe('physical phones, as a key figure', () => {
  const spec = KPI_METRIC_SPECS.physicalPhones
  it('stands beside its handsets for each phone', () => {
    expect(spec.value(KPI)).toBe(70_746_694)
    expect(metricQualifier(spec, KPI, 1)).toBe('estimated · 1.16 IMEIs each')
  })

  it('tells a figure no run has counted yet from none at all', () => {
    const before = { ...KPI, physicalPhones: null, imeisPerPhone: null }
    expect(spec.value(before)).toBeUndefined()
    expect(metricQualifier(spec, before, 1)).toBe('not counted yet')
    const none = { ...KPI, physicalPhones: 0, imeisPerPhone: null }
    expect(spec.value(none)).toBe(0)
    expect(metricQualifier(spec, none, 1)).not.toBe('not counted yet')
  })
})
