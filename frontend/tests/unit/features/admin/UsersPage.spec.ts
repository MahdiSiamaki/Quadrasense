import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'

vi.mock('@/features/auth/useAuth', async (original) => ({
  ...(await original<typeof import('@/features/auth/useAuth')>()),
  useAuth: () => ({ can: () => true }),
}))

import UsersPage from '@/features/admin/users/UsersPage.vue'

/*
  The guard keeps one account able to manage users and roles. One is still worth saying out loud:
  lose that person's password or phone and only the server's command line gets anybody back in
  (ADR-027).
*/

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function page(administrators: number) {
  vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
    if (path === '/api/v1/users/administrators') return { count: administrators } as never
    if (path.startsWith('/api/v1/roles')) return [] as never
    return { items: [], total: 0, page: 1, pageSize: 25 } as never
  })

  wrapper = mount(UsersPage, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]],
      stubs: { RouterLink: { template: '<a><slot /></a>' }, CreateUserDialog: true },
    },
  })
  await flushPromises()
  return wrapper
}

describe('the users page', () => {
  it('warns while only one active account can manage users and roles', async () => {
    const w = await page(1)

    const warning = w.find('[data-testid="few-administrators"]')
    expect(warning.exists()).toBe(true)
    expect(warning.text()).toContain('Only one active account can manage users and roles.')
    expect(warning.text()).toContain('command line')
  })

  it('says nothing once there are two', async () => {
    const w = await page(2)

    expect(w.find('[data-testid="few-administrators"]').exists()).toBe(false)
  })
})
