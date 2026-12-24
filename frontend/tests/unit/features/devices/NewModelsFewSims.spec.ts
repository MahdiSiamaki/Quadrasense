import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'
import { api } from '@/api/client'
import { deviceVisit, newVisit } from '@/features/devices/deviceVisit'
import NewModelsPage from '@/features/devices/NewModelsPage.vue'

/*
  A model with more than twenty handsets for each SIM that held them is a few devices changing their IMEI (IM-05). It is
  left out of the new models, the page says how many are, and it is one press away.
*/
const cleanup: (() => void)[] = []
afterEach(() => { for (const undo of cleanup.splice(0)) undo() })

const model = { tac: '35672854', brand: 'Samsung', model: 'Galaxy A26', deviceType: 'Smartphone', firstSeen: '2026-10-20', networkAgeDays: 6, daysSeen: 7, firstDayImeis: 41, handsets: 1_220, sims: 1_180 }

async function open(leftOut: number) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/new', component: {} }, { path: '/devices/:tac', component: {} }] })
  await router.push('/new')
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const get = vi.spyOn(api, 'get').mockImplementation(async (path, params) => {
    if (path === '/api/v1/devices/arrivals/status') return { ready: true, dataThrough: '2026-10-31', dataStart: '2026-01-26' } as never
    if (path === '/api/v1/devices/new-models') {
      const few = (params as { fewSims?: boolean }).fewSims
      return { rows: few ? [] : [model], total: few ? 0 : 1, page: 1, pageSize: 50, from: '2026-10-02', to: '2026-10-31', dataThrough: '2026-10-31', fewSimsLeftOut: few ? 0 : leftOut } as never
    }
    return { deviceTypes: [] } as never
  })
  const view = mount(NewModelsPage, { global: {
    plugins: [router, [VueQueryPlugin, { queryClient }]], provide: { [deviceVisit]: newVisit() }, stubs: { ModelArrivalsChart: true, AsyncBoundary: { template: '<div><slot /></div>' } },
  } })
  cleanup.push(() => { view.unmount(); queryClient.clear() })
  for (let i = 0; i < 4; i++) await flushPromises()
  return { view, router, asked: () => get.mock.calls.filter(([path]) => path === '/api/v1/devices/new-models').at(-1)?.[1] }
}

it('says how many models are left out, and shows them alone when asked', async () => {
  const { view, router, asked } = await open(3)
  expect(asked()).toMatchObject({ fewSims: false })
  expect(view.text()).toContain('3 models seen on only a few SIMs are left out.')
  await view.findAll('button').find((b) => b.text() === 'Show them')!.trigger('click')
  await flushPromises()
  expect(asked()).toMatchObject({ fewSims: true, page: 1 })
  expect(router.currentRoute.value.query).toMatchObject({ fewSims: 'true' })
  expect(view.text()).not.toContain('left out')
})

it('says nothing when none is left out', async () => {
  const { view } = await open(0)
  expect(view.text()).toContain('Galaxy A26')
  expect(view.text()).not.toContain('left out')
})
