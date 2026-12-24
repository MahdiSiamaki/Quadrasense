import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import type { BrandsView } from '@/api/planning'
import { setLanguage } from '@/i18n'
import { provideReportMode } from '@/lib/report-mode'

/*
  Which brands keep their customers (NF-08): of the numbers that changed handset, by the brand they had before. The
  share is of those who changed, a brand nobody left has none, and a filter has no such figures to give.
*/
const run = { runId: 7, asOfSequence: 247, asOfDate: '2026-10-31', publishedAt: '2026-11-01T02:00:00Z', hasNumbers: true, hasModelIndex: true, method: 2 }
const brand = (name: string, left: number, stayed: number, gained: number) => ({
  brand: name, left, stayed, gained, lost: left - stayed, net: gained - (left - stayed),
  to: [{ brand: 'Apple', changes: 40 }], from: [{ brand: 'Nokia', changes: 30 }], months: [{ month: '2026-09', stayedPercent: null, net: -4 }],
})
const view: BrandsView = {
  run, built: true, months: ['2026-09', '2026-10'], month: null, changes: 1_000, sameModel: 1,
  rows: [brand('Samsung', 400, 170, 200), brand('Xiaomi', 300, 98, 250), brand('Nokia', 0, 0, 5)],
}
const asked = vi.hoisted(() => ({ month: null as (() => string | null) | null, enabled: null as (() => boolean) | null }))
const data = ref<BrandsView | null>(null)
vi.mock('@/api/planning', async (original) => ({
  ...(await original<object>()),
  usePlanningBrands: (_run: unknown, month: () => string | null, enabled: () => boolean) => {
    Object.assign(asked, { month, enabled })
    return { data, isPending: ref(false), isError: ref(false), error: ref(null), isPlaceholderData: ref(false), refetch: vi.fn() }
  },
}))
const { default: PlanningBrandsCard } = await import('@/features/planning/PlanningBrandsCard.vue')
const { default: BrandsTable } = await import('@/features/planning/BrandsTable.vue')

beforeEach(() => {
  data.value = view
  setLanguage('en')
})
const cells = (row: { findAll: (s: string) => { text: () => string }[] }) => row.findAll('th, td').map((c) => c.text()).filter(Boolean)

describe('which brands keep their customers', () => {
  it('shows the share that stayed, what was gained and lost, and no share where nobody left', () => {
    const rows = mount(BrandsTable, { props: { rows: view.rows } }).findAll('tbody tr')
    const shown = rows.map(cells).filter((c) => c.length > 1)
    expect(shown[0]!.join('|')).toContain('Samsung|400|42.5%|200|230|')
    expect(shown[0]!.at(-1)).toMatch(/^[-−]30$/)
    expect(shown[1]!.at(-1)).toBe('+48')
    expect(shown[2]!.join('|')).toContain('Nokia|0|—|5|0|+5')
  })

  it('opens a brand on the page, and has nothing to press in an exported picture', () => {
    const page = mount(BrandsTable, { props: { rows: view.rows } })
    expect(page.findAll('tbody button')).toHaveLength(view.rows.length)
    const Report = defineComponent({
      setup() {
        provideReportMode({ pixelRatio: 2 })
        return () => h(BrandsTable, { rows: view.rows })
      },
    })
    const report = mount(Report)
    expect(report.findAll('button')).toHaveLength(0)
    expect(report.findAll('thead th').map((th) => th.text())[0]).toBe('Brand')
    expect(cells(report.findAll('tbody tr')[0]!).join('|')).toContain('Samsung|400|42.5%|200|230|')
  })

  it('says what the shares are of, and what is left out of them', () => {
    const text = mount(PlanningBrandsCard, { props: { run: 7, filtered: false } }).text()
    expect(text).toContain('1,000 changes of handset, both brands known.')
    expect(text).toContain('1 change to the same model again is left out.')
  })

  it('asks for one month when it is chosen, and for all of them first', async () => {
    const card = mount(PlanningBrandsCard, { props: { run: 7, filtered: false } })
    expect(asked.month!()).toBeNull()
    expect(card.findAll('option').map((o) => o.text())).toEqual(['All months', 'Sep 2026', 'Oct 2026'])
    await card.get('select').setValue('2026-10')
    expect(asked.month!()).toBe('2026-10')
  })

  it('shows and asks for nothing under a filter, and says why', () => {
    const card = mount(PlanningBrandsCard, { props: { run: 7, filtered: true } })
    expect(asked.enabled!()).toBe(false)
    expect(card.find('table').exists()).toBe(false)
    expect(card.text()).toContain('These figures are for the whole network only. Clear the filters to see them.')
  })

  it('tells a run from before the measure from a network where nobody changed', () => {
    data.value = { ...view, built: false, rows: [], months: [] }
    const card = mount(PlanningBrandsCard, { props: { run: 7, filtered: false } })
    expect(card.find('table').exists()).toBe(false)
    expect(card.text()).not.toContain('0 changes')
  })
})
