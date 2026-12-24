import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import type { SlotsView } from '@/api/planning'
import { setLanguage } from '@/i18n'

/*
  The second SIM (NF-06) and physical phones (NF-07). One slot in use is not another operator's SIM, and the page says so
  above its figures; a campaign list of a class is offered to who may ask for one, with the class's own size.
*/
const run = { runId: 7, asOfSequence: 247, asOfDate: '2026-10-31', publishedAt: '2026-11-01T02:00:00Z', hasNumbers: true, hasModelIndex: true, method: 2 }
const cls = (key: string, numbers: number) => ({ class: key, label: key, numbers, bindings: numbers, handsets: numbers, sharePercent: numbers / 10 })
const view: SlotsView = {
  run, filtered: false, built: true, totalNumbers: 1_000, classes: [cls('one-slot', 600), cls('both-slots', 120), cls('single-sim', 200), cls('not-known', 80)],
  trend: [], phones: { handsets: 1_160, phones: 1_000 }, noData: [],
}
const held = new Set<string>()
const data = ref<SlotsView | null>(null)
vi.mock('@/features/auth/useAuth', async (original) => ({ ...(await original<object>()), useAuth: () => ({ can: (code: string) => held.has(code) }) }))
vi.mock('@/api/planning', async (original) => ({
  ...(await original<object>()),
  useSlots: () => ({ data, isPending: ref(false), isError: ref(false), error: ref(null), isPlaceholderData: ref(false), dataUpdatedAt: ref(1), refetch: vi.fn() }),
}))
const { default: PlanningSlotsView } = await import('@/features/planning/PlanningSlotsView.vue')

const stubs = { PlanningBreakdown: true, PlanningNumbers: true, PlanningTrendChart: true, NotesButton: true, IdentifierExportDialog: true }
const draw = (more: Partial<SlotsView> = {}) => {
  data.value = { ...view, ...more }
  return mount(PlanningSlotsView, { props: { run, filter: {}, canExport: true, canOpenDevice: true }, global: { stubs } })
}
beforeEach(() => {
  held.clear()
  setLanguage('en')
})

describe('the second SIM', () => {
  it('says before any figure what one slot in use does not prove', () => {
    const text = draw().text()
    expect(text).toContain('One slot in use means the other is empty or holds another operator’s SIM. The data cannot say which.')
    expect(text.indexOf('The data cannot say which.')).toBeLessThan(text.indexOf('600'))
  })

  it('names the four classes in words, and opens the one that is pressed', async () => {
    const page = draw()
    const tiles = page.findAll('button[aria-pressed]')
    expect(tiles.map((t) => t.get('p').text())).toEqual(['Our SIM in one slot', 'Our SIMs in both slots', 'Phone with one IMEI', 'Second IMEI not known'])
    expect(tiles.map((t) => t.attributes('aria-pressed'))).toEqual(['true', 'false', 'false', 'false'])
    await tiles[1]!.trigger('click')
    expect(page.getComponent({ name: 'PlanningBreakdown' }).props('planningClass')).toBe('both-slots')
  })

  // 1.47 million numbers with an iPhone are in one slot by their other phone (2026-10-31): iPhones have no rule.
  it('says under a filter that the class is still by all the handsets of a number', () => {
    const note = 'Narrowed to numbers holding such a handset: their class is still decided by all their handsets'
    expect(draw().text()).not.toContain(note)
    expect(draw({ filtered: true, trend: [] }).text()).toContain(note)
  })

  it('sets the phones beside the handsets they are counted from', () => {
    expect(draw().get('dl').findAll('dd').map((d) => d.text())).toEqual(['1,160', '1,000', '1.16'])
    expect(draw({ phones: null }).find('dl').exists()).toBe(false)
  })

  it('tells a run from before it was counted from a network with none', () => {
    const page = draw({ built: false, classes: [], phones: null })
    expect(page.text()).toContain('The second SIM was not counted for this delivery.')
    expect(page.findAll('button[aria-pressed]')).toHaveLength(0)
  })

  it('offers the numbers and a campaign list only to who may have them, with the size of the class', async () => {
    expect(draw().findComponent({ name: 'PlanningNumbers' }).exists()).toBe(false)
    held.add('campaign.export')
    expect(draw().findComponent({ name: 'IdentifierExportDialog' }).exists()).toBe(false)
    held.add('lookup.subscriber')
    const page = draw()
    expect(page.findComponent({ name: 'PlanningNumbers' }).exists()).toBe(true)
    await page.findAll('button[aria-pressed]')[1]!.trigger('click')
    const dialog = page.getComponent({ name: 'IdentifierExportDialog' })
    expect(dialog.props()).toMatchObject({ rows: 120, request: { source: 'campaign', view: 'slots', class: 'both-slots', runId: 7 }, identifiers: ['msisdn'] })
  })
})
