import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'
import { useAppearance } from '@/lib/appearance'
import { getWidget } from '@/features/dashboard/registry'
import { CONTRACT, defaultConfig } from '@/features/dashboard/registry/contract'
import { DASHBOARD_CONTEXT } from '@/features/dashboard/types/widget'
import { FEED_QUALITY, FLAGGED_DAYS, FRESHNESS, MISSING_DAYS, SNAPSHOTS } from './cardFixtures'

/*
  What each card draws, in both languages (ADR-033, Decision 13). Every covered card is drawn as an export draws it,
  from its snapshot, and as the dashboard does, from the API - under every count unit, with unknown devices shown and
  hidden, and under every choice and switch of its settings. On a Persian page none of it is English but for codes
  (IMEI, TAC, GSMA...) and stored names (a vendor, a model, a GSMA device type): not its text, not what it says to a
  screen reader or on hover, not its charts' names or tooltips.
*/

type Option = Record<string, unknown>
const drawn: Option[] = []

vi.mock('echarts/core', () => ({
  use: () => {},
  init: () => ({
    setOption: (option: Option) => drawn.push(option),
    on: () => {},
    off: () => {},
    getZr: () => ({ on: () => {}, off: () => {} }),
    resize: () => {},
    dispose: () => {},
    dispatchAction: () => {},
    getOption: () => ({}),
    isDisposed: () => false,
    getWidth: () => 600,
    getHeight: () => 300,
  }),
  graphic: { LinearGradient: class {} },
}))

vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...actual, useAuth: () => ({ can: () => true, user: ref({ permissions: [] }) }) }
})

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/client')>()
  const { answer } = await import('./cardFixtures')
  return { ...actual, api: { ...actual.api, get: async (path: string) => answer(path) } }
})

/** Codes keep their letters in Persian: they are what people type into other systems. */
const CODES = /(?<![A-Za-z])(?:MSISDN|IMSI|IMEI|TAC|SIM|eSIM|GSMA|LTE|VoLTE|IMS|IoT|M2M|eUICC|ISO|HyperLogLog)(?![A-Za-z])/g

/** Names stored as they came, shown as stored in either language. */
const STORED: Record<string, RegExp> = {
  'device.top': /Samsung|Apple|Xiaomi|Huawei|Nokia/g,
  'device.distribution': /Mobile Phone\/Feature phone|Smartphone|Tablet/g,
  'device.newModels': /Samsung|Xiaomi|Galaxy A26|Redmi 15C/g,
}

function englishLeft(type: string, text: string): string[] {
  const left = text
    .replace(/[⁦-⁩]/g, '')
    .replace(STORED[type] ?? /$^/g, ' ')
    .replace(CODES, ' ')
  return left.match(/[A-Za-z]{2,}/g) ?? []
}

const SPOKEN = ['aria-label', 'title', 'placeholder', 'alt']

/** A card's text, and what it says to a screen reader or on hover. */
function cardText(root: Element): string {
  const spoken = [...root.querySelectorAll('*')].flatMap((el) => SPOKEN.map((name) => el.getAttribute(name) ?? ''))
  return [root.textContent ?? '', ...spoken].join(' ')
}

const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x : x ? [x] : []) as Record<string, unknown>[]

/** A chart's own words: its series, its axes, its legend, and its tooltip for every point. */
function chartWords(option: Option): string[] {
  const words: string[] = []
  const series = list(option['series'])
  const axes = [...list(option['xAxis']), ...list(option['yAxis'])]
  for (const one of series) if (typeof one['name'] === 'string') words.push(one['name'])
  for (const axis of axes) if (typeof axis['name'] === 'string') words.push(axis['name'])
  for (const legend of list(option['legend'])) for (const entry of (legend['data'] as unknown[] | undefined) ?? []) words.push(String(entry))
  const tooltip = option['tooltip'] as { trigger?: string; formatter?: (params: unknown) => string } | undefined
  if (typeof tooltip?.formatter === 'function') {
    const categories = axes.flatMap((axis) => (axis['data'] as unknown[] | undefined) ?? [])
    const points = Math.max(0, ...series.map((one) => ((one['data'] as unknown[] | undefined) ?? []).length))
    for (let i = 0; i < points; i++) {
      const params = tooltip.trigger === 'axis' ? [{ dataIndex: i, seriesIndex: 0 }] : { dataIndex: i, name: String(categories[i] ?? ''), value: 1000 }
      words.push(tooltip.formatter(params))
    }
  }
  return words.map((word) => word.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))
}

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:any(.*)*', component: { template: '<div />' } }] })

interface Drawing {
  countBy?: string
  includeUnknownDevice?: boolean
  mode?: 'export' | 'view'
  config?: Record<string, unknown>
  data?: unknown
}

/** A card as the dashboard draws it: from its snapshot in an export, from the API on the page. */
async function draw(type: string, { countBy = 'bindings', includeUnknownDevice = false, mode = 'export', config, data }: Drawing = {}) {
  const spec = CONTRACT.types[type]!
  drawn.length = 0
  const instance = {
    id: 'w_card0001',
    type,
    configVersion: spec.configVersion,
    title: null,
    subtitle: null,
    config: config ?? defaultConfig(type),
    overrides: {},
    layout: { x: 0, y: 0, w: 12, h: 8 },
  }
  const snapshot =
    mode === 'export'
      ? { id: instance.id, type, status: 'ok', reason: null, data: data ?? SNAPSHOTS[type as keyof typeof SNAPSHOTS], asOf: '2026-10-06', notes: [], effective: {} }
      : undefined
  const wrapper = mount(getWidget(type)!.component, {
    props: { instance, lens: { countBy, includeUnknownDevice, range: 'all' }, active: true, mode, snapshot } as never,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }], router] as never,
      provide: {
        [DASHBOARD_CONTEXT as symbol]: { mode: ref(mode), setLensFilter: () => {}, dataThrough: ref('2026-10-06'), refreshToken: ref(0), snapshot: ref(null) },
      },
    },
    attachTo: document.body,
  })
  for (let i = 0; i < 6; i++) await flushPromises()
  return wrapper
}

/** Every setting a card can be given: its presets, every choice of each list, each switch the other way. */
function settings(type: string): [string, Record<string, unknown>][] {
  const base = defaultConfig(type)
  const all: [string, Record<string, unknown>][] = [['default', base]]
  for (const preset of getWidget(type)!.presets ?? []) all.push([`preset ${preset.key}`, { ...base, ...preset.config }])
  for (const [field, f] of Object.entries(CONTRACT.types[type]!.config)) {
    if (f.kind === 'enum') for (const value of f.values ?? []) all.push([`${field}=${value}`, { ...base, [field]: value }])
    if (f.kind === 'bool') all.push([`${field}=${!base[field]}`, { ...base, [field]: !base[field] }])
  }
  return all
}

const COVERED = Object.keys(SNAPSHOTS)

beforeAll(() => {
  // A chart starts only once its box has a size, which the test DOM never gives.
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 })
})

afterAll(() => {
  delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
  delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight
})

afterEach(() => {
  i18n.global.locale.value = 'en'
  document.body.innerHTML = ''
})

describe('in Persian, every covered card', () => {
  it.each(COVERED)('%s says nothing in English but codes and stored names', async (type) => {
    i18n.global.locale.value = 'fa'
    const measures = (CONTRACT.types[type] as { measures?: string[] }).measures
    const english: string[] = []
    for (const mode of ['export', 'view'] as const)
      for (const includeUnknownDevice of [false, true])
        for (const countBy of measures?.length ? measures : ['bindings'])
          for (const [name, config] of settings(type)) {
            const wrapper = await draw(type, { mode, includeUnknownDevice, countBy, config })
            const words = [cardText(wrapper.element), ...drawn.flatMap(chartWords)].flatMap((text) => englishLeft(type, text))
            if (words.length) english.push(`${mode}, unknown ${includeUnknownDevice}, ${countBy}, ${name}: ${[...new Set(words)].join(' ')}`)
            wrapper.unmount()
          }
    expect(english).toEqual([])
  })
})

describe('in Persian', () => {
  it('names a device class in Persian, and a GSMA device type as stored', async () => {
    i18n.global.locale.value = 'fa'
    const mix = await draw('device.classMix', { config: { display: 'table' } })
    expect(mix.text()).toContain('گوشی هوشمند')
    expect(mix.text()).toContain('گوشی ساده')
    expect(mix.text()).toContain('سایر')
    expect(mix.text()).not.toContain('Smartphone')

    const types = await draw('device.distribution', { config: { ...defaultConfig('device.distribution'), display: 'table' } })
    expect(types.text()).toContain('Mobile Phone/Feature phone')
    expect(types.text()).toContain('Smartphone')
  })

  it('names a capability as the configure form does', async () => {
    i18n.global.locale.value = 'fa'
    const card = await draw('device.capabilities')
    expect(card.text()).toContain('تماس اضطراری IMS')
    expect(card.text()).not.toContain('emergency')
  })

  it('writes figures in Persian digits and the identifier of a model in Latin ones', async () => {
    i18n.global.locale.value = 'fa'
    const card = await draw('device.newModels', { mode: 'view' })
    expect(card.text()).toContain('۳ مدل نخست از ۱۲ مدلی')
    expect(card.text()).toContain('۶ روز')
    expect(card.text()).toContain('نامعلوم')
    expect(card.text()).toContain('35672854')
    expect(card.find('a[href="/devices/new-models"]').text()).toBe('همه مدل‌های جدید ←')
  })

  it('puts the arrivals chart legend where the line of reading ends, read from the right', async () => {
    i18n.global.locale.value = 'fa'
    await draw('device.modelArrivals', { config: { ...defaultConfig('device.modelArrivals'), display: 'chart' } })
    const legend = drawn.at(-1)!['legend'] as { left?: number; right?: number; data?: string[] }
    expect(legend.left).toBe(0)
    expect(legend.right).toBeUndefined()
    expect(legend.data).toEqual(['کد TAC ثبت‌نشده در GSMA', 'شناخته‌شده در GSMA'])
  })

  it("names a flagged day's findings in the trend's tooltip in Persian", async () => {
    i18n.global.locale.value = 'fa'
    await draw('population.trend')
    const tooltip = drawn.at(-1)!['tooltip'] as { formatter: (params: unknown) => string }
    const keys = (drawn.at(-1)!['xAxis'] as { data: string[] }).data
    const flagged = tooltip.formatter([{ dataIndex: keys.indexOf(FLAGGED_DAYS[0]!) }])
    expect(flagged).toContain('IMEIهای یک رقم جابه‌جاشده')
    expect(flagged).not.toMatch(/shifted/)
  })
})

describe('in English', () => {
  it('reads as it did', async () => {
    const top = await draw('device.top', { mode: 'view', countBy: 'handsets' })
    expect(top.text()).toContain('Counted by handsets (estimated). Click a bar to filter.')
    expect(top.text()).toContain(
      'Handsets are distinct IMEIs. These do not overlap — a handset belongs to exactly one vendor — so the values add up.',
    )
    expect(top.find('code').text()).toBe('000000')

    const trend = await draw('population.trend')
    expect(trend.text()).toContain('2 days are missing from the source and appear as gaps rather than interpolated points:')
    expect(trend.text()).toContain('2 shaded days are ones whose file looked unlike the ordinary days')

    // A line break between a sentence's component and the link after it is no space at all.
    const models = await draw('device.newModels', { mode: 'view' })
    expect(models.text()).toContain('Top 3 of 12 models first seen between Sep 7, 2026 and Oct 6, 2026. All new models →')
  })

  it('agrees a single day with its verb', async () => {
    // "1 day is missing ... and appear", "1 shaded week contain": sentences split around a figure, until 2026-12-09.
    const one = {
      changes: (SNAPSHOTS['population.trend'] as { changes: unknown[] }).changes,
      freshness: [{ ...FRESHNESS[0]!, missingBusinessDates: MISSING_DAYS.slice(0, 1) }, FRESHNESS[1]!],
      feedQuality: {
        ...FEED_QUALITY,
        days: FEED_QUALITY.days.map((day) => (day.date === FLAGGED_DAYS[1] ? { ...day, flagged: false, findings: [] } : day)),
      },
    }
    const byDay = await draw('population.trend', { data: one })
    expect(byDay.text()).toContain('1 day is missing from the source and appears as a gap rather than an interpolated point:')
    expect(byDay.text()).toContain('1 shaded day is one whose file')

    const byWeek = await draw('population.trend', { data: one, config: { ...defaultConfig('population.trend'), grain: 'week' } })
    expect(byWeek.text()).toContain('1 shaded week contains 1 day whose file')
  })
})

describe('a card on the page', () => {
  afterEach(() => useAppearance().set('language', 'en'))

  it('follows a change of language without being drawn again', async () => {
    const top = await draw('device.top', { mode: 'view', config: { ...defaultConfig('device.top'), display: 'table' } })
    const kpi = await draw('metric.kpi', { mode: 'view' })
    expect(top.find('th').text()).toBe('Vendor')
    expect(kpi.text()).toContain('Active bindings')

    useAppearance().set('language', 'fa')
    await nextTick()
    expect(top.find('th').text()).toBe('سازنده')
    expect(top.text()).toContain('برای فیلتر کردن، روی یک ردیف کلیک کنید.')
    expect(kpi.text()).toContain('پیوندهای فعال')
  })

  it("redraws a chart's names in the new language", async () => {
    await draw('population.trend', { mode: 'view' })
    expect((drawn.at(-1)!['series'] as { name: string }[])[0]!.name).toBe('Active bindings')

    useAppearance().set('language', 'fa')
    await nextTick()
    expect((drawn.at(-1)!['series'] as { name: string }[])[0]!.name).toBe('پیوندهای فعال')
  })
})
