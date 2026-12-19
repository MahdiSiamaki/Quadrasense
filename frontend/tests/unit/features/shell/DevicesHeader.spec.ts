import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import { i18n } from '@/i18n'
import DevicesHeader from '@/features/devices/DevicesHeader.vue'
import { deviceVisit, newVisit } from '@/features/devices/deviceVisit'

vi.mock('@/features/auth/useAuth', () => ({
  Permission: { ImportView: 'import.view' }, useAuth: () => ({ can: () => false }),
}))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  i18n.global.locale.value = 'en'
})

it.each(['en', 'fa'] as const)('uses the default 30 days once idle and drops a zero total in %s', async lang => {
  i18n.global.locale.value = lang
  let idle!: () => void
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => { idle = callback; return 2 })
  vi.stubGlobal('cancelIdleCallback', vi.fn())
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/devices', name: 'devices', component: {} }, { path: '/devices/new-models', name: 'new-models', component: {} }],
  })
  const visit = newVisit()
  visit.catalogue = { manufacturer: 'Sample', page: '3' }
  visit.models.preset = '7'
  visit.models.brand = 'Sample'
  await router.push({ path: '/devices', query: visit.catalogue })
  const get = vi.spyOn(api, 'get').mockResolvedValueOnce({ ready: true, dataThrough: '2026-03-20' })
    .mockResolvedValueOnce({ total: 14, rows: [] })
  const queryClient = new QueryClient()
  const view = mount(DevicesHeader, { global: {
    plugins: [router, [VueQueryPlugin, { queryClient }]], provide: { [deviceVisit]: visit },
  } })
  try {
    await flushPromises()
    expect(get).not.toHaveBeenCalled()
    const links = view.findAll('a[data-tab]')
    expect(links).toHaveLength(2)
    expect(links[1]!.attributes('href')).toBe('/devices/new-models')
    expect(links[1]!.find('span.tabular').exists()).toBe(false)
    idle()
    await flushPromises()
    const defaults = { knownOnly: true, page: 1, pageSize: 50, from: '2026-02-19', to: '2026-03-20' }
    expect(get).toHaveBeenLastCalledWith('/api/v1/devices/new-models', defaults, expect.anything())
    expect(links[1]!.get('span.tabular').text()).toBe(lang === 'fa' ? '۱۴' : '14')
    await links[1]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('new-models')
    expect(links[1]!.attributes('aria-current')).toBe('page')
    queryClient.setQueryData(['model-arrivals', 'list', defaults], { total: 0, rows: [] })
    await flushPromises()
    expect(links[1]!.find('span.tabular').exists()).toBe(false)
    await links[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual(visit.catalogue)
    expect(visit.models.brand).toBe('Sample')
  } finally { view.unmount(); queryClient.clear() }
})
