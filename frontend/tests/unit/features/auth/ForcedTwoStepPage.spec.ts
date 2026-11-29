import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ref } from 'vue'
import { api } from '@/api/client'

vi.mock('@/features/auth/useAuth', async (original) => ({
  ...(await original<typeof import('@/features/auth/useAuth')>()),
  useAuth: () => ({ user: ref({ displayName: 'A Person' }) }),
}))

import ForcedTwoStepPage from '@/features/auth/ForcedTwoStepPage.vue'
import TwoStepCard from '@/features/profile/TwoStepCard.vue'

/*
  Why an authenticator is demanded (ADR-027). As it ships, every account needs one; a deployment that turns
  that off can still have a role demand it. Both screens that say so said "a role you hold" for every
  account, found in the browser on 2026-11-28.
*/

const options = (everyone: boolean) => ({
  recoverByEmail: false,
  recoverBySms: false,
  twoStepAvailable: true,
  rememberDays: 7,
  codeMinutes: 10,
  captchaRequired: false,
  twoStepRequiredForEveryone: everyone,
})

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function mountWith(component: object, everyone: boolean) {
  vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
    if (path === '/api/v1/auth/options') return options(everyone) as never
    if (path === '/api/v1/auth/me/two-step') {
      return { available: true, enabled: true, enabledAt: '2026-11-01T00:00:00Z', recoveryCodesLeft: 8, required: true } as never
    }
    throw new Error(`unexpected ${path}`)
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<p>home</p>' } },
      { path: '/login', component: { template: '<p>login</p>' } },
    ],
  })
  wrapper = mount(component, {
    global: {
      plugins: [router, [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]],
      stubs: { TwoStepSetup: true },
    },
  })
  await flushPromises()
  return wrapper
}

describe('the page that holds an account until it has an authenticator', () => {
  it('says every account needs one, as it ships', async () => {
    const w = await mountWith(ForcedTwoStepPage, true)

    expect(w.text()).toContain('Every account needs it before it can be used.')
    expect(w.text()).not.toContain('A role you hold')
  })

  it('names the role where a deployment demands it only of some', async () => {
    const w = await mountWith(ForcedTwoStepPage, false)

    expect(w.text()).toContain('A role you hold requires it before you can continue.')
  })
})

describe('the profile card of an account that must keep its authenticator', () => {
  it('says why it cannot be turned off: every account needs one', async () => {
    const w = await mountWith(TwoStepCard, true)

    expect(w.text()).toContain('Every account needs it, so it cannot be turned off.')
    expect(w.text()).not.toContain('A role you hold')
  })

  it('names the role where only a role demands it', async () => {
    const w = await mountWith(TwoStepCard, false)

    expect(w.text()).toContain('A role you hold requires it, so it cannot be turned off here.')
  })
})
