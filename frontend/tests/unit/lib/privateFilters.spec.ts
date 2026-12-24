import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import { forgetAll, recall } from '@/lib/session-memory'
import { deviceVisit, newVisit } from '@/features/devices/deviceVisit'
import DeviceListPage from '@/features/devices/DeviceListPage.vue'
import RiskListView from '@/features/risk/RiskListView.vue'
import type { RiskRule } from '@/api/risk'

const destroy: (() => void)[] = []
afterEach(() => {
  for (const cleanup of destroy.splice(0)) cleanup()
  vi.restoreAllMocks()
  forgetAll()
})

async function setup(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: {} }] })
  await router.push(path)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  destroy.push(() => queryClient.clear())
  const plugins = [router, [VueQueryPlugin, { queryClient }] as [typeof VueQueryPlugin, { queryClient: QueryClient }]]
  return { router, plugins }
}

it('reads earlier device links, submits only an exact lookup and never shares the private term', async () => {
  const { router, plugins } = await setup('/list?type=Tablet&os=Sample&sort=tac&dir=desc&page=3&query=secret')
  vi.spyOn(api, 'get').mockResolvedValue({ manufacturers: [], deviceTypes: [{ value: 'Tablet', models: 1 }], operatingSystems: [{ value: 'Sample', models: 1 }] })
  const post = vi.spyOn(api, 'post').mockResolvedValue({ items: [], total: 0, timing: { elapsedMs: 1 } })
  const view = mount(DeviceListPage, { global: { plugins, provide: { [deviceVisit]: newVisit() } } })
  destroy.push(() => view.unmount())
  await flushPromises()
  expect(post.mock.calls[0]?.[1]).toMatchObject({ query: null, deviceType: 'Tablet', operatingSystem: 'Sample', sort: 'tac', descending: true, page: 3, pageSize: 40 })
  const box = view.get('#device-q')
  await box.setValue('000000')
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  await box.trigger('keydown.enter')
  await box.trigger('blur')
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenLastCalledWith('/api/v1/devices/search', expect.objectContaining({ query: '000000', page: 1 }), expect.anything())
  expect(recall('devices.search')).toBe('000000')
  expect(router.currentRoute.value.query).toEqual({ deviceType: 'Tablet', operatingSystem: 'Sample', sort: 'tac', descending: 'true' })
})

it('rejects a count below the floor and audits one valid override without exposing either threshold', async () => {
  const { router, plugins } = await setup('/list?tab=imei&page=3&pageSize=100&threshold=99&tacsThreshold=9&deviceTypes=Tablet')
  vi.spyOn(api, 'get').mockResolvedValue({ rows: [] })
  const post = vi.spyOn(api, 'post').mockResolvedValue({
    columns: [], rows: [], total: 0, reachable: 0, threshold: 283, tacsThreshold: null, asOf: '2026-10-10', kind: 'imei',
  })
  const rule = {
    rule: 'Randomisation20', list: 'ImeiWindow', family: 'Imei', unit: 'SIMs', windowFrom: null,
    threshold: 283, tacsThreshold: 10, floor: 6, flaggedDays: [], hasDataQualityView: true,
  } as unknown as RiskRule
  const view = mount(RiskListView, { props: { rules: [rule], deviceTypes: ['Tablet'], canExport: false },
    global: { plugins, stubs: { RiskDistributionChart: true, RiskDailyChart: true } } })
  destroy.push(() => view.unmount())
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  expect(post.mock.calls[0]?.[1]).toEqual({
    rule: rule.rule, view: 'risk', threshold: null, tacsThreshold: null, deviceTypes: ['Tablet'],
    level: null, newOnly: false, page: 3, pageSize: 100,
  })
  const input = view.get('[data-filters] input')
  await input.setValue('4')
  await input.trigger('keydown.enter')
  await input.trigger('focusout')
  await flushPromises()
  expect(input.attributes('aria-invalid')).toBe('true')
  expect(post).toHaveBeenCalledTimes(1)
  await input.setValue('۲۸۵')
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  await input.trigger('keydown.enter')
  await input.trigger('focusout')
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(2)
  expect(post.mock.calls[1]?.[1]).toMatchObject({ threshold: 285, page: 1 })
  expect(router.currentRoute.value.query).toEqual({ tab: 'imei', pageSize: '100', deviceTypes: 'Tablet' })
})
