import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import { i18n } from '@/i18n'
import PlanningPage from '@/features/planning/PlanningPage.vue'
import RiskPage from '@/features/risk/RiskPage.vue'

const denied = new Set<string>()
vi.mock('@/features/auth/useAuth', async original => ({
  ...await original<typeof import('@/features/auth/useAuth')>(),
  useAuth: () => ({ can: (code: string) => !denied.has(code) }),
}))
afterEach(() => {
  vi.restoreAllMocks()
  denied.clear()
  i18n.global.locale.value = 'en'
})

async function render(path: string) {
  vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}))
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/planning', component: PlanningPage }, { path: '/risk', component: RiskPage },
  ] })
  await router.push(path)
  const queryClient = new QueryClient()
  const view = mount({ template: '<RouterView />' }, { global: { plugins: [router, [VueQueryPlugin, { queryClient }]] } })
  await flushPromises()
  return { router, view, close: () => { view.unmount(); queryClient.clear() } }
}

for (const language of ['en', 'fa'] as const) {
  it.each([
    ['/planning', 'bands', 'esim', 6], ['/risk', 'imei', 'sim', 5],
  ] as const)('returns from the third tab to the second on %s in ' + language, async (path, second, third, count) => {
    i18n.global.locale.value = language
    const { router, view, close } = await render(path + '?tab=unknown' + (path === '/planning' ? '&vendor=Sample' : ''))
    try {
      const tabs = view.findAll('a[data-tab]')
      expect(tabs).toHaveLength(count)
      expect(tabs[0]!.attributes('aria-current')).toBe('page')
      for (const [index, tab] of [[1, second], [2, third]] as const) {
        expect(tabs[index]!.attributes('href')).toContain('tab=' + tab)
        await tabs[index]!.trigger('click')
        await flushPromises()
        expect(router.currentRoute.value.query.tab).toBe(tab)
        if (path === '/planning') expect(router.currentRoute.value.query.vendor).toBe('Sample')
      }
      router.back()
      await flushPromises()
      expect(router.currentRoute.value.query.tab).toBe(second)
      expect(tabs[1]!.attributes('aria-current')).toBe('page')
    } finally { close() }
  })
}

it('does not expose a forbidden list even when the link names it', async () => {
  denied.add('lookup.imei')
  const { view, close } = await render('/risk?tab=imei')
  try {
    expect(view.findAll('a[data-tab]')).toHaveLength(4)
    expect(view.find('[href*="tab=imei"]').exists()).toBe(false)
    expect(view.get('[aria-current=page]').attributes('href')).toBe('/risk?tab=overview')
  } finally { close() }
})
