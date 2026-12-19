import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { VueQueryPlugin } from '@tanstack/vue-query'
import LogDownload from '@/features/monitoring/LogDownload.vue'
import { api } from '@/api/client'
import { i18n } from '@/i18n'
import PeriodField from '@/design-system/PeriodField.vue'
import { recentDays } from '@/lib/periods'
import { addDays, today } from '@/lib/jalali'
import { CURRENT_USER_KEY, type CurrentUser } from '@/api/auth'
import { queryClient } from '@/lib/queryClient'
import { router } from '@/router'
import { groupsFor } from '@/features/shell/navigation'
import { sectionsFor } from '@/features/settings/sections'
import { dayRange } from '@/features/monitoring/logFilters'
import { health, percent, severity, stats, type Snapshot } from '@/features/monitoring/monitor'

afterEach(() => {
  queryClient.clear()
  vi.unstubAllGlobals()
})

function signIn(permissions: string[]) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })))
  queryClient.setQueryData(CURRENT_USER_KEY, {
    id: 8, username: 'operator', permissions, roles: [], mustChangePassword: false, mustSetUpTwoStep: false,
  } as unknown as CurrentUser)
}

it('explains the download limit quietly and announces only a failed download', async () => {
  signIn(['data.export'])
  const download = vi.spyOn(api, 'download').mockRejectedValue(new Error('offline'))
  // W7: the button opens a panel that says the count and the limit before a format is chosen.
  const panel = () => document.body.querySelector('[role=dialog]')!
  const formats = () => [...panel().querySelectorAll('button')]
  try {
    const view = mount(LogDownload, {
      global: { plugins: [[VueQueryPlugin, { queryClient }]] },
      props: { count: 10001, disabled: false, query: {} },
      attachTo: document.body,
    })
    await view.get('button').trigger('click')
    expect(panel().textContent).toContain(i18n.global.t('filterBar.limit'))
    expect(formats().map((b) => b.disabled)).toEqual([true, true])
    expect(document.body.querySelector('[role=alert]')).toBeNull()
    expect(download).not.toHaveBeenCalled()

    await view.setProps({ count: 10000 })
    formats()[0]!.click()
    await flushPromises()
    expect(download).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('[role=alert]')!.textContent!.trim()).toBe(i18n.global.t('logs.failed'))
    view.unmount()
  } finally {
    download.mockRestore()
  }
})

describe('monitoring navigation', () => {
  it('moves audit out of Settings without stranding readers or old bookmarks', async () => {
    signIn(['audit.view'])
    expect(sectionsFor(['audit.view']).some(s => s.key === 'audit')).toBe(false)
    expect(groupsFor(['audit.view']).flatMap(g => g.items).map(i => i.key)).toContain('monitoring')
    await router.push('/monitoring')
    expect(router.currentRoute.value.path).toBe('/monitoring/audit')
    await router.push('/settings/audit?request=reference')
    expect(router.currentRoute.value.fullPath).toBe('/monitoring/audit?request=reference')
    await router.push('/monitoring/system')
    expect(router.currentRoute.value.name).toBe('no-access')
  })

  it('keeps audit and infrastructure permissions independent', async () => {
    signIn(['system.admin'])
    await router.push('/monitoring')
    expect(router.currentRoute.value.path).toBe('/monitoring/health')
    await router.push('/monitoring/audit')
    expect(router.currentRoute.value.name).toBe('no-access')
    expect(groupsFor(['import.view']).flatMap(g => g.items).map(i => i.key)).not.toContain('monitoring')
  })
})

describe('interpretation of readings and log dates', () => {
  it('sets both ends of a quick range before the parent sends either prop back', async () => {
    const dates = mount(PeriodField, {
      global: { stubs: { teleport: true } },
      props: { modelValue: { preset: '', from: '', to: '' }, presets: [recentDays(7, 'Last 7 days')] },
    })
    await dates.get('button').trigger('click')
    await dates.get('[data-period="7"]').trigger('click')
    expect(dates.emitted('update:modelValue')).toEqual([[{
      preset: '7', from: addDays(today(), -6), to: today(),
    }]])
    dates.unmount()
  })
  it('shows critical pressure even when a different drive is missing', () => {
    const snapshot = { history: [], volumes: [{ space: null }, { space: { totalBytes: 100, availableBytes: 1 } }], databases: [] }
    expect(health(snapshot as unknown as Snapshot)).toBe('critical')
  })
  it('uses the following local midnight even across a year boundary', () => {
    expect(dayRange('2026-12-30', '2026-12-31')).toEqual({
      from: new Date(2026, 11, 30).toISOString(), to: new Date(2027, 0, 1).toISOString(),
    })
    expect(dayRange('', '')).toEqual({ from: undefined, to: undefined })
  })
  it('does not count missing samples as zero and retains real zeros', () => {
    expect(stats([null, Number.NaN])).toBeNull()
    expect(stats([0, null, 2, 4])).toEqual({ min: 0, max: 4, mean: 2, p95: 4 })
    expect(stats(Array.from({ length: 100 }, (_, i) => i + 1))?.p95).toBe(95)
  })
  it('uses available space and reports pressure at the documented thresholds', () => {
    expect(percent({ totalBytes: 100, availableBytes: 15 })).toBe(85)
    expect([null, 84.9, 85, 95].map(severity)).toEqual(['unknown', 'normal', 'warning', 'critical'])
  })
})
