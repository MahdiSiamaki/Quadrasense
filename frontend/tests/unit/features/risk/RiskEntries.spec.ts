import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'
import { api } from '@/api/client'
import type { RiskListResult, RiskOverviewRule, RiskRule } from '@/api/risk'
import RiskLevels from '@/features/risk/RiskLevels.vue'
import RiskListView from '@/features/risk/RiskListView.vue'
import RiskNew from '@/features/risk/RiskNew.vue'
import RiskTable from '@/features/risk/RiskTable.vue'
import { setLanguage } from '@/i18n'

/*
  Each entry is judged by its own evidence, unless its whole list is held (IM-16), and what the run before did not have is
  marked and can be shown alone (IM-17).
*/
const count = (more: Partial<RiskOverviewRule> = {}): RiskOverviewRule =>
  ({ rule: 'HighDeviceCount30', level: 'RiskSignal', capped: false, listed: 394, signals: 371, anomalies: 23, dataQuality: 0, newEntries: 31, reference: 493, ...more })
const row = (key: string, isNew: boolean) => ({ key, isNew, level: 'RiskSignal' as const, assessable: true, drillable: false, reasons: [], values: {} })
const page = { rule: 'HighDeviceCount30', view: 'risk', kind: 'imsi', threshold: 5, columns: [], rows: [row('4321100******01', true), row('4321100******02', false)],
  total: 2, reachable: 2, page: 1, pageSize: 50, masked: true, ruleSetVersion: 'v3', asOf: '2026-10-31', comparedWith: '2026-10-30', newEntries: 1 } as unknown as RiskListResult

const cleanup: (() => void)[] = []
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo()
  setLanguage('en')
})

describe('the levels of a list', () => {
  it('are counted entry by entry', () => {
    const text = mount(RiskLevels, { props: { count: count() } }).text()
    expect(text).toContain('371 risk signals')
    expect(text).toContain('23 anomalies')
  })

  it('are one for a list held as a whole, with the length it is held against', () => {
    const text = mount(RiskLevels, { props: { count: count({ capped: true, level: 'Anomaly', signals: 0, anomalies: 688, listed: 688 }) } }).text()
    expect(text).toContain('Anomaly (list held as a whole)')
    expect(text).toContain('493 in the reference month')
    expect(text).not.toContain('688')
  })
})

describe('new entries', () => {
  it('are counted from the day of the run before, and nothing is said when there is nothing to say', () => {
    const say = (n: number | null, since: string | null, brief = false) => mount(RiskNew, { props: { count: n, since, brief } }).text().replace(/\s+/g, ' ')
    expect(say(31, '2026-10-30')).toBe('31 new since Oct 30, 2026')
    expect(say(31, '2026-10-30', true)).toBe('31 new')
    expect(say(0, '2026-10-30')).toBe('')
    expect(say(null, null)).toBe('')
  })

  it('carry a mark in the list, beside their level', () => {
    const rows = mount(RiskTable, { props: { label: 'SIMs', page } }).findAll('tbody tr')
    expect(rows[0]!.text()).toMatch(/Risk signal\s*New/)
    expect(rows[1]!.text()).not.toContain('New')
  })
})

describe('what a list shows', () => {
  async function open(answer: Partial<RiskListResult> = {}) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/risk', component: {} }] })
    await router.push('/risk?tab=sim')
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    vi.spyOn(api, 'get').mockResolvedValue({ rows: [], rules: [count()] })
    const post = vi.spyOn(api, 'post').mockResolvedValue({ ...page, ...answer })
    const rule = { rule: 'HighDeviceCount30', list: 'Sims', family: 'Sim', unit: 'IMEIs', windowDays: 30, windowFrom: '2026-10-02', windowTo: '2026-10-31', daysWithData: 30,
      threshold: 5, tacsThreshold: null, floor: 3, cappingChecks: [], flaggedDays: [], hasDataQualityView: true } as unknown as RiskRule
    const view = mount(RiskListView, { props: { rules: [rule], deviceTypes: [], canExport: false },
      global: { plugins: [router, [VueQueryPlugin, { queryClient }]], stubs: { RiskDistributionChart: true, RiskDailyChart: true, RiskTable: true } } })
    cleanup.push(() => { view.unmount(); queryClient.clear() })
    await flushPromises()
    const show = view.findAll('select').find((s) => s.text().includes('Risk signals and anomalies'))!
    return { view, post, router, show, last: () => post.mock.calls.at(-1)?.[1] }
  }

  it('is both levels, one of them, or what crossed through feed defects, and never two at once', async () => {
    const { router, show, last } = await open()
    expect(last()).toMatchObject({ view: 'risk', level: null, newOnly: false })
    await show.setValue('Anomaly')
    await flushPromises()
    expect(last()).toMatchObject({ view: 'risk', level: 'Anomaly' })
    expect(router.currentRoute.value.query).toMatchObject({ level: 'Anomaly' })
    await show.setValue('dataQuality')
    await flushPromises()
    expect(last()).toMatchObject({ view: 'dataQuality' })
    expect(last()).not.toHaveProperty('level')
    expect(router.currentRoute.value.query).not.toHaveProperty('level')
    await show.setValue('')
    await flushPromises()
    expect(last()).toMatchObject({ view: 'risk', level: null })
  })

  it('is only the new entries when asked, and does not offer that with no run to compare with', async () => {
    const { view, last } = await open()
    await view.get('input[type=checkbox]').setValue(true)
    await flushPromises()
    expect(last()).toMatchObject({ newOnly: true })
    expect((await open({ comparedWith: null, newEntries: null })).view.find('input[type=checkbox]').exists()).toBe(false)
  })
})
