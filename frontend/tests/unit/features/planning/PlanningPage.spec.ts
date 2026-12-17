import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { formatDateTimeBoth, formatFull, formatSequenceBoth } from '@/lib/format'
import { setLanguage } from '@/i18n'

/*
  The planning page shows the server's classes and says what the data cannot answer. Nothing here is
  classed by the page: the API module is mocked and the page is checked for what it puts on screen,
  and for what it holds back from someone who may not look up numbers.
*/
const held = new Set<string>()

vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...original, useAuth: () => ({ can: (p: string) => held.has(p) }) }
})

vi.mock('vue-router', async importOriginal => ({
  ...await importOriginal<typeof import('vue-router')>(),
  useRoute: () => ({ query: { tab: 'sunset' } }),
  useRouter: () => ({ replace: vi.fn() }),
  RouterLink: { template: '<a><slot /></a>' },
}))

const run = { runId: 1790000000000, asOfSequence: 246, asOfDate: '2026-10-10', publishedAt: '2026-10-27T05:00:00Z', hasNumbers: true, hasModelIndex: false }

const sunset = {
  run,
  filtered: false,
  totalNumbers: 1000,
  classes: [
    { class: 'ready-lte', label: 'Ready: LTE or 5G', numbers: 700, bindings: 900, handsets: 800, sharePercent: 70 },
    { class: 'ready-lpwan', label: 'Ready: LTE-M / NB-IoT only', numbers: 10, bindings: 10, handsets: 10, sharePercent: 1 },
    { class: 'exposed', label: 'Exposed: 2G/3G only', numbers: 190, bindings: 200, handsets: 195, sharePercent: 19 },
    { class: 'not-assessable', label: 'Not assessable', numbers: 100, bindings: 120, handsets: 90, sharePercent: 10 },
  ],
  notAssessable: [{ class: 'unknown-device', label: 'An unknown device (000000 or malformed IMEI)', numbers: 100, bindings: 120, handsets: 0, sharePercent: 10 }],
  exposedGsmOnly: 40,
  exposedIot: 12,
  paired: 3,
  trend: [],
  modelTrend: [],
  noData: [{ topic: 'VoLTE', reason: 'The GSMA catalogue has no VoLTE field.' }],
}

const query = <T>(value: T) => ({ data: ref(value), isPending: ref(false), isError: ref(false), error: ref(null), refetch: vi.fn() })
const published = ref([run])

vi.mock('@/api/planning', () => ({
  usePlanningStatus: () =>
    query({ deployed: true, runs: published, running: null, stale: null, catalogue: { tacVersionId: 1595, parserVersion: 1, models: 271830, unparsedModels: 709, volteMentions: 2 } }),
  useSunset: (selected: () => number) => ({
    ...query(sunset),
    data: computed(() => ({
      ...sunset,
      run: published.value.find(r => r.runId === selected()),
      classes: sunset.classes.map(c => ({ ...c, numbers: c.numbers + (selected() - run.runId) })),
    })),
  }),
  useEsim: () => query(null),
  useIot: () => query(null),
}))

const { default: PlanningPage } = await import('@/features/planning/PlanningPage.vue')

function render() {
  return mount(PlanningPage, {
    global: {
      stubs: { PlanningBreakdown: true, PlanningNumbers: true, PlanningTrendChart: true },
    },
  })
}

beforeEach(() => {
  held.clear()
  published.value = [run]
  setLanguage('en')
})

describe('the planning page', () => {
  const october = { ...run, runId: run.runId + 1, asOfSequence: 247, asOfDate: '2026-10-31', publishedAt: '2026-11-06T04:27:28.725Z' }
  const revised = { ...october, runId: run.runId + 2, publishedAt: '2026-11-28T06:35:09Z' }

  it('opens the newest run and lists each delivery once in descending order', async () => {
    published.value = [revised, october, run]
    const page = render()
    const list = page.get('select')
    expect(list.findAll('option').map(o => o.text())).toEqual(['Oct 31', 'Oct 10'])
    expect(list.element.value).toBe(String(revised.runId))
    expect(page.get('button[aria-pressed] p.tabular').text()).toBe('702')
    await list.setValue(String(run.runId))
    expect(page.get('button[aria-pressed] p.tabular').text()).toBe('700')
  })

  it.each(['en', 'fa'] as const)('keeps the displayed run and names its publication time in %s until another is chosen', async (language) => {
    setLanguage(language)
    published.value = [october, run]
    const page = render()
    const list = page.get('select')
    const figure = () => page.get('button[aria-pressed] p.tabular').text()
    expect(figure()).toBe(formatFull(701))

    published.value = [revised, october, run]
    await flushPromises()
    const delivery = formatSequenceBoth(october.asOfSequence, october.asOfDate)
    const time = formatDateTimeBoth(october.publishedAt)
    expect(list.element.value).toBe(String(october.runId))
    expect(figure()).toBe(formatFull(701))
    expect(list.element.selectedOptions[0]?.text).toBe(
      language === 'en' ? `${delivery}, published ${time}` : `${delivery}، منتشرشده در ${time}`,
    )
    await list.setValue(String(revised.runId))
    expect(list.element.value).toBe(String(revised.runId))
    expect(figure()).toBe(formatFull(702))
    expect(list.findAll('option').map(o => o.element.value)).toEqual([String(revised.runId), String(run.runId)])
  })

  it('shows each class as a share of the stated denominator', async () => {
    held.add('planning.view')
    const page = render()
    await flushPromises()

    const text = page.text()
    expect(text).toContain('Exposed: 2G/3G only')
    expect(text).toContain('190')
    expect(text).toContain('19.0% of numbers')
    expect(text).toContain('GSM (2G) only')
  })

  it('says VoLTE has no data rather than showing a number for it', async () => {
    held.add('planning.view')
    const text = render().text()

    expect(text).toContain('VoLTE: no data')
  })

  it('holds the numbers back from someone who may not look them up', async () => {
    held.add('planning.view')
    const without = render()
    expect(without.findComponent({ name: 'PlanningNumbers' }).exists()).toBe(false)

    held.add('lookup.subscriber')
    const withLookup = render()
    expect(withLookup.findComponent({ name: 'PlanningNumbers' }).exists()).toBe(true)
  })
})
