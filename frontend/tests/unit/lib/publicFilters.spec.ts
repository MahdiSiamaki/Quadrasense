import { flushPromises, mount, shallowMount } from '@vue/test-utils'
import { h } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import { deviceVisit, newVisit } from '@/features/devices/deviceVisit'
import NewModelsPage from '@/features/devices/NewModelsPage.vue'
import DeviceImageReviewPage from '@/features/devices/DeviceImageReviewPage.vue'
import ImportCenterPage from '@/features/imports/ImportCenterPage.vue'
import UsersPage from '@/features/admin/users/UsersPage.vue'
import PlanningPage from '@/features/planning/PlanningPage.vue'
import AnalysisPage from '@/features/monitoring/AnalysisPage.vue'
import SystemPage from '@/features/monitoring/SystemPage.vue'
import ViewBar from '@/features/dashboard/components/ViewBar.vue'
import { useDashboardLens } from '@/features/dashboard/composables/useDashboardLens'

vi.mock('@/features/auth/useAuth', () => ({
  Permission: { UserManage: 'manage', DeviceView: 'browse' }, useAuth: () => ({ can: () => false }),
}))

const destroy: (() => void)[] = []
afterEach(() => {
  for (const cleanup of destroy.splice(0)) cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function setup(query: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/list', component: {} }] })
  await router.push('/list?' + query)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const plugins = [router, [VueQueryPlugin, { queryClient }] as [typeof VueQueryPlugin, { queryClient: QueryClient }]]
  const global = { plugins, provide: { [deviceVisit]: newVisit() } }
  destroy.push(() => queryClient.clear())
  const get = vi.spyOn(api, 'get').mockImplementation(async path => {
    if (path === '/api/v1/devices/arrivals/status') return { ready: true, dataThrough: '2026-03-20' }
    if (path === '/api/v1/planning/status') return { deployed: true, runs: [{ runId: 72, hasNumbers: true, asOfSequence: 6 }] }
    if (path.includes('/roles')) return [{ code: 'example' }]
    if (path.includes('image-candidates')) return { items: [], total: 250 }
    if (path.includes('imports') && !path.endsWith('/imports')) return []
    return { items: [], total: 0 }
  })
  const post = vi.spyOn(api, 'post').mockResolvedValue({ result: { points: [], summary: { count: 0 } } })
  return { router, global, get, post }
}

const cases = [
  ['import history', ImportCenterPage, 'fileName=sample.csv&source=SQM&status=Failed,Quarantined&page=3', '/api/v1/imports',
    { fileName: 'sample.csv', source: 'SQM', status: 'Failed,Quarantined', page: 3, pageSize: 25 }],
  ['users', UsersPage, 'role=example&active=false&sort=created&page=2', '/api/v1/users/',
    { role: 'example', active: false, sort: 'created', page: 2, pageSize: 25, search: undefined }],
  ['new models', NewModelsPage, 'brand=Sample&knownOnly=false&deviceType=Tablet&preset=7&page=2', '/api/v1/devices/new-models',
    { brand: 'Sample', knownOnly: false, fewSims: false, deviceType: 'Tablet', from: '2026-03-14', to: '2026-03-20', page: 2, pageSize: 50 }],
  ['proposed images', DeviceImageReviewPage, 'status=approved&brand=Sample&sourceType=manual&onNetwork=true&warnings=high&sort=score&page=3',
    '/api/v1/devices/image-candidates', { status: 'approved', brand: 'Sample', sourceType: 'manual', onNetwork: true, warnings: 'high', sort: 'score', page: 3, pageSize: 48 }],
  ['current images', DeviceImageReviewPage, 'tab=current&status=verified&page=2', '/api/v1/devices/images',
    { status: 'verified', page: 2, pageSize: 24 }],
  ['network planning', PlanningPage, 'run=72&vendor=Sample&model=Example&deviceType=Tablet&tab=sunset', '/api/v1/planning/sunset',
    { vendor: 'Sample', model: 'Example', deviceType: 'Tablet', run: 72 }],
] as const

for (const [name, component, link, path, expected] of cases) {
  it('restores ' + name + ' and preserves its API parameters', async () => {
    const { global, get, router } = await setup(link + '&search=private')
    const view = shallowMount(component, { global })
    destroy.push(() => view.unmount())
    await flushPromises()
    expect(get.mock.calls.find(([p]) => p === path)?.[1]).toEqual(expected)
    expect(router.currentRoute.value.query).toEqual(Object.fromEntries(new URLSearchParams(link)))
    if (name === 'network planning') {
      expect(get.mock.calls.some(([p]) => p.includes('/devices/'))).toBe(false)
      await router.push('/list?run=999')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({})
      expect(get.mock.calls.filter(([p]) => p === path).at(-1)?.[1]).toMatchObject({ run: 72, model: undefined })
    }
  })
}

it('restores analytics instants, metric and process selection without changing request boundaries', async () => {
  const from = '2026-12-01T10:00:00.000Z', to = '2026-12-02T10:00:00.000Z'
  const { global, post, router } = await setup('metric=ram&currentOnly=true&from=' + from + '&to=' + to)
  const view = shallowMount(AnalysisPage, { global })
  destroy.push(() => view.unmount())
  await flushPromises()
  expect(post.mock.calls[0]?.[1]).toEqual({ metric: 'ram', range: { from, to, currentOnly: true } })
  expect(router.currentRoute.value.query).toEqual({ metric: 'ram', currentOnly: 'true', from, to })
})

it('restores the inventory filter without adding a server search', async () => {
  vi.stubGlobal('__UI_STACK__', {})
  const { global, get, router } = await setup('search=version&unknown=drop')
  const view = mount(SystemPage, { global: { ...global, stubs: { RefreshControls: true, AsyncBoundary: true } } })
  destroy.push(() => view.unmount())
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ search: 'version' })
  expect(get.mock.calls[0]?.slice(0, 2)).toEqual(['/api/v1/monitoring/snapshot', undefined])
})

it('keeps saved dashboard filters and adds history only for card selection and clearing', async () => {
  const { global, router } = await setup('countBy=bindings&hideUnknown=1')
  const push = vi.spyOn(router, 'push')
  const replace = vi.spyOn(router, 'replace')
  const view = mount({
    setup() {
      const lens = useDashboardLens()
      return { ...lens }
    },
    render() {
      return h(ViewBar, {
        widgets: [], defaults: { deviceType: 'Tablet' }, view: { deviceType: 'Tablet', ...this.urlLens },
        onClearFilters: this.clearFilters, onRemoveFilter: key => this.setFilter(key, undefined),
      })
    },
  }, { global })
  destroy.push(() => view.unmount())
  expect(view.find('[data-chips] button').exists()).toBe(false)
  view.vm.setFilter('vendor', 'Sample')
  await flushPromises()
  expect(push).toHaveBeenCalledTimes(1)
  await view.get('[data-chips] button').trigger('click')
  await flushPromises()
  expect(replace).toHaveBeenCalledTimes(1)
  view.vm.setFilter('vendor', 'Sample')
  await flushPromises()
  await view.get('[data-chips] > button').trigger('click')
  await flushPromises()
  expect(push).toHaveBeenCalledTimes(3)
  expect(router.currentRoute.value.query).toEqual({ countBy: 'bindings', hideUnknown: '1' })
  expect(view.get('[data-chips]').text()).toContain('Tablet')
})

// Before W6 a custom period could hold one end. Such a link reads as running from that day to the latest, or from the first
// recorded day to that one (the owner, 2026-12-19): the open end stays open, as the server reads it.
for (const [link, from, to] of [['from=2026-02-01', '2026-02-01', undefined], ['to=2026-02-28', undefined, '2026-02-28']] as const) {
  it(`reads an old new-models link, ${link}, as open at its other end`, async () => {
    const { global, get, router } = await setup(link)
    const view = shallowMount(NewModelsPage, { global })
    destroy.push(() => view.unmount())
    await flushPromises()
    expect(get.mock.calls.filter(([p]) => p === '/api/v1/devices/new-models').at(-1)?.[1]).toMatchObject({ from, to })
    expect(router.currentRoute.value.query).toMatchObject(Object.fromEntries(new URLSearchParams(link)))
  })
}
