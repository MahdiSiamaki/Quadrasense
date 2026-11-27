import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { AuditIntegrity } from '@/api/admin'
import AuditIntegrityBanner from '@/features/admin/audit/AuditIntegrityBanner.vue'

/*
  Whether the audit trail is still what was written (ADR-028). Intact is said quietly; broken is an
  alert that says where the chain first fails, because that is where an investigation starts.
*/

const intact: AuditIntegrity = {
  status: 'intact',
  checkedAt: '2026-11-27T10:00:00Z',
  sealed: 18638,
  unsealed: 0,
  unverifiable: 0,
  firstBrokenSeq: null,
  problem: null,
}

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function banner(state: AuditIntegrity) {
  vi.spyOn(api, 'get').mockImplementation(async () => state as never)
  wrapper = mount(AuditIntegrityBanner, {
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]] },
  })
  await flushPromises()
  return wrapper
}

describe('the audit integrity banner', () => {
  it('says quietly that every entry still matches its seal', async () => {
    const w = await banner(intact)

    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.find('[role="status"]').text()).toContain('Sealed and intact.')
    expect(w.text()).toContain('18,638')
  })

  it('raises an alert naming where the chain first fails and what was found there', async () => {
    const w = await banner({
      ...intact,
      status: 'broken',
      firstBrokenSeq: 1204,
      problem: 'The event entry 17039 no longer matches seal 1204.',
    })

    const alert = w.find('[role="alert"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('The audit trail has been altered.')
    expect(alert.text()).toContain('seal 1204')
    expect(alert.text()).toContain('17039')
  })

  it('says plainly when the server cannot seal at all, and offers no check', async () => {
    const w = await banner({ ...intact, status: 'unavailable', sealed: 0, checkedAt: null })

    expect(w.text()).toContain('Not sealed.')
    expect(w.findAll('button')).toHaveLength(0)
  })

  it('checks the whole chain when asked, and shows what that found', async () => {
    const w = await banner(intact)
    const post = vi.spyOn(api, 'post').mockImplementation(async () =>
      ({ ...intact, status: 'broken', firstBrokenSeq: 9, problem: 'Seal 9 is missing.' }) as never)

    await w.find('button').trigger('click')
    await flushPromises()

    expect(post).toHaveBeenCalledWith('/api/v1/audit/integrity/verify', {})
    expect(w.find('[role="alert"]').text()).toContain('Seal 9 is missing.')
  })
})
