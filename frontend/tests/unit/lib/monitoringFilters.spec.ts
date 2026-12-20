import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import * as client from '@/api/client'
import AuditLogPage from '@/features/admin/audit/AuditLogPage.vue'
import EventsPage from '@/features/monitoring/EventsPage.vue'
import LogDownload from '@/features/monitoring/LogDownload.vue'

vi.mock('@/features/auth/useAuth', () => ({
  Permission: { DataExport: 'export', AuditView: 'audit' }, useAuth: () => ({ can: () => true }),
}))

const destroy: (() => void)[] = []
afterEach(() => {
  for (const cleanup of destroy.splice(0)) cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function render(path: string, component: typeof EventsPage | typeof AuditLogPage) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/logs', component: {} }] })
  await router.push(path)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = mount(component, { global: {
    plugins: [router, [VueQueryPlugin, { queryClient }]],
    stubs: { RefreshControls: true, MonitoringHeader: true, AuditIntegrityBanner: true },
  } })
  destroy.push(() => { view.unmount(); queryClient.clear() })
  await flushPromises()
  return { view, router }
}

const audit = { items: [], total: 3, failures: 0, denials: 0, page: 1, pageSize: 50 }
it('rejects an invalid IP, applies an exact name once and keeps private fields out of audit links', async () => {
  const get = vi.spyOn(client.api, 'get').mockImplementation(async path => path.endsWith('actions') ? [] : audit)
  const { view, router } = await render('/logs?request=sample&outcome=denied&category=data&page=2&actor=private&sourceIp=private', AuditLogPage)
  const calls = () => get.mock.calls.filter(([path]) => path === '/api/v1/audit/')
  expect(calls().at(-1)?.[1]).toMatchObject({ correlationId: 'sample', outcome: 'denied', category: 'data', page: 2, pageSize: 50 })
  const count = calls().length
  await view.get('button[aria-controls][aria-expanded=false]:not([aria-haspopup])').trigger('click')
  const ip = view.get('#audit-ip')
  await ip.setValue('999.invalid')
  await ip.trigger('keydown.enter')
  await ip.trigger('blur')
  await flushPromises()
  expect(ip.attributes('aria-invalid')).toBe('true')
  expect(calls()).toHaveLength(count)
  await ip.setValue('')
  const actor = view.get('#audit-actor')
  await actor.setValue('sample')
  await flushPromises()
  expect(calls()).toHaveLength(count)
  expect(view.getComponent(LogDownload).props('disabled')).toBe(true)
  expect(view.getComponent(LogDownload).props('filters')).toEqual(calls().at(-1)?.[1])
  await actor.trigger('keydown.enter')
  await actor.trigger('blur')
  await flushPromises()
  expect(calls()).toHaveLength(count + 1)
  expect(calls().at(-1)?.[1]).toMatchObject({ actor: 'sample', page: 1 })
  expect(view.getComponent(LogDownload).props('filters')).toEqual(calls().at(-1)?.[1])
  expect(router.currentRoute.value.query).toEqual({ request: 'sample', outcome: 'denied', category: 'data' })
})

function events(total: number) {
  return {
    result: { items: [{ id: 'sample', source: '/sample/{id:long}', kind: 'http', level: 'info', method: 'GET', status: 200, at: '2026-01-10T00:00:00Z' }],
      sources: [], methods: [], codes: [], summary: { total, slowCount: 0, errors: 0, p95: 2 } },
    recording: { retrying: false, lastCommit: null, pending: 0, dropped: 0 },
  }
}
it('cancels the older archive request, holds its export and ignores its late answer', async () => {
  let late!: (value: unknown) => void
  const post = vi.spyOn(client.api, 'post').mockResolvedValueOnce(events(12))
    .mockImplementationOnce(() => new Promise(resolve => { late = resolve }))
    .mockResolvedValueOnce(events(7))
  const { view, router } = await render('/logs?term=test&minutes=60&kind=http&source=%2Fsample%2F%7Bid%3Along%7D&pageSize=50&slow=true', EventsPage)
  expect(post.mock.calls[0]?.[1]).toMatchObject({ term: 'test', kind: 'http', source: '/sample/{id:long}', slow: true, page: 1, pageSize: 50, order: 'newest' })
  expect(view.get('tbody').text()).toContain('/sample/{id}')
  await view.get('tbody button').trigger('click')
  expect(view.get('tbody').text()).toContain('/sample/{id:long}')
  const level = view.get('[data-filters] select')
  await level.setValue('warning')
  await flushPromises()
  expect(view.getComponent(LogDownload).props('disabled')).toBe(true)
  expect(view.find('tbody').exists()).toBe(true)
  await level.setValue('error')
  await flushPromises()
  expect(post.mock.calls[1]?.[2]?.aborted).toBe(true)
  late(events(500))
  await flushPromises()
  expect(view.getComponent(LogDownload).props('count')).toBe(7)
  expect(view.getComponent(LogDownload).props('query')).toEqual(post.mock.calls[2]?.[1])
  expect(router.currentRoute.value.query.level).toBe('error')
})

it('blocks both formats above the limit or when the rows are stale, even in an open panel', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  const download = vi.spyOn(client.api, 'download').mockResolvedValue({ blob: new Blob([]), filename: null })
  vi.spyOn(client, 'saveFile').mockImplementation(() => {})
  const view = mount(LogDownload, { props: { count: 10001, disabled: false, filters: { outcome: 'failure' } },
    global: { stubs: { teleport: true } } })
  destroy.push(() => view.unmount())
  await view.get('button').trigger('click')
  const formats = () => view.findAll('[role=dialog] button')
  expect(formats()).toHaveLength(2)
  expect(formats().every(b => b.attributes('disabled') !== undefined)).toBe(true)
  await view.setProps({ count: 10000, disabled: true })
  expect(formats().every(b => b.attributes('disabled') !== undefined)).toBe(true)
  expect(download).not.toHaveBeenCalled()
  await view.setProps({ disabled: false })
  await formats()[1]!.trigger('click')
  await flushPromises()
  expect(download).toHaveBeenCalledWith('/api/v1/audit/download', { filters: { outcome: 'failure' }, format: 'json', query: undefined })
})

// Before W6 a custom period could hold one end. Such a link reads as running from that day to the latest, or from the first
// recorded day to that one (the owner, 2026-12-19), and the period says which.
for (const [link, from, to, said] of [
  ['from=2026-12-01', '2026-12-01T00:00:00', undefined, 'From Dec 1, 2026'],
  ['to=2026-12-01', undefined, '2026-12-02T00:00:00', 'Through Dec 1, 2026'],
] as const) {
  it(`reads an old audit link, ${link}, as open at its other end`, async () => {
    const get = vi.spyOn(client.api, 'get').mockImplementation(async path => path.endsWith('actions') ? [] : audit)
    const { view, router } = await render('/logs?' + link, AuditLogPage)
    const asked = get.mock.calls.filter(([path]) => path === '/api/v1/audit/').at(-1)?.[1]
    expect(asked).toMatchObject({ from: from && new Date(from).toISOString(), to: to && new Date(to).toISOString() })
    expect(view.text()).toContain(said)
    expect(router.currentRoute.value.query).toEqual(Object.fromEntries(new URLSearchParams(link)))
  })
}
