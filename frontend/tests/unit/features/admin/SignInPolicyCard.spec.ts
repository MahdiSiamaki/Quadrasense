import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api, ApiError } from '@/api/client'
import type { SignInPolicy } from '@/api/admin'
import SignInPolicyCard from '@/features/admin/security/SignInPolicyCard.vue'

/*
  The sign-in policy (ADR-030): read by whoever reads the audit log, changed by an administrator. A value
  out of range is said before the server has to, and what the server refuses is shown beside its field.
*/

const shipped: SignInPolicy = {
  sessionHours: 24,
  idleMinutes: 480,
  rememberDays: 7,
  lockoutAttempts: 5,
  lockoutFirstMinutes: 1,
  lockoutLongestMinutes: 15,
  passwordMinLength: 12,
  passwordMaxAgeDays: 0,
  passwordHistory: 0,
}

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function card(canChange: boolean, policy: SignInPolicy = shipped) {
  vi.spyOn(api, 'get').mockImplementation(async () => policy as never)
  wrapper = mount(SignInPolicyCard, {
    props: { canChange },
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]] },
  })
  await flushPromises()
  return wrapper
}

describe('the sign-in policy card', () => {
  it('describes the policy in words, an "off" value as what it means', async () => {
    const w = await card(false)

    expect(w.get('[data-testid="policy-sessionHours"]').text()).toBe('24 hours')
    // One is one: the shipped first lock is a minute, and read "1 minutes" on the first real page.
    expect(w.get('[data-testid="policy-lockoutFirstMinutes"]').text()).toBe('1 minute, doubling')
    expect(w.get('[data-testid="policy-passwordMaxAgeDays"]').text()).toBe('never')
    expect(w.get('[data-testid="policy-passwordHistory"]').text()).toBe('none')
    expect(w.find('[data-testid="change-policy"]').exists()).toBe(false)
  })

  it('says a value out of range before sending it, and will not save it', async () => {
    const w = await card(true)
    await w.get('[data-testid="change-policy"]').trigger('click')

    await w.get('#policy-sessionHours').setValue('30')
    expect(w.text()).toContain('1 to 24.')

    await w.get('#policy-sessionHours').setValue('12')
    await w.get('#policy-lockoutLongestMinutes').setValue('1')
    await w.get('#policy-lockoutFirstMinutes').setValue('10')
    expect(w.text()).toContain('Not shorter than the first lock.')

    const save = w.findAll('button').find((b) => b.text() === 'Save policy')!
    expect(save.attributes('disabled')).toBeDefined()
  })

  it('sends the whole policy, with the change, and says it was recorded', async () => {
    const w = await card(true)
    const put = vi.spyOn(api, 'put').mockImplementation(async (_path, body) => body as never)

    await w.get('[data-testid="change-policy"]').trigger('click')
    await w.get('#policy-passwordHistory').setValue('5')
    await w.get('form').trigger('submit')
    await flushPromises()

    expect(put).toHaveBeenCalledWith('/api/v1/security/policy', { ...shipped, passwordHistory: 5 })
    expect(w.text()).toContain('Saved, and recorded in the audit log.')
    expect(w.get('[data-testid="policy-passwordHistory"]').text()).toBe('the 5 most recent')
  })

  it('reads a history of one as the most recent password', async () => {
    const w = await card(true)
    vi.spyOn(api, 'put').mockImplementation(async (_path, body) => body as never)

    await w.get('[data-testid="change-policy"]').trigger('click')
    await w.get('#policy-passwordHistory').setValue('1')
    await w.get('form').trigger('submit')
    await flushPromises()

    expect(w.get('[data-testid="policy-passwordHistory"]').text()).toBe('the most recent one')
  })

  it('shows what the server refused beside its field', async () => {
    const w = await card(true)
    vi.spyOn(api, 'put').mockRejectedValue(
      new ApiError(400, { status: 400, errors: { idleMinutes: ['Idle sign-out is 5 to 480 minutes, or 0 for none.'] } }, null))

    await w.get('[data-testid="change-policy"]').trigger('click')
    await w.get('#policy-rememberDays').setValue('3')
    await w.get('form').trigger('submit')
    await flushPromises()

    expect(w.text()).toContain('Idle sign-out is 5 to 480 minutes, or 0 for none.')
  })
})
