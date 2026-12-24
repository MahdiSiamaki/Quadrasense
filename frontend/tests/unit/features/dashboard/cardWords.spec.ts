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
import {
  EXPLORER_QUERY,
  EXPLORER_RESULT,
  FEED_QUALITY,
  FLAGGED_DAYS,
  FRESHNESS,
  IMPORT_PAGE,
  MISSING_DAYS,
  OPS_FRESHNESS,
  RISK_DEVICE_TYPES,
  RISK_REASON,
  SNAPSHOTS,
  snapshotOf,
  TAC_VERSIONS,
} from './cardFixtures'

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
    convertToPixel: () => 300,
    getWidth: () => 600,
    getHeight: () => 300,
  }),
  graphic: { LinearGradient: class {} },
  format: { getTextRect: (text: string) => ({ width: text.length * 6, height: 11 }), encodeHTML: (text: string) => text },
}))

vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...actual, useAuth: () => ({ can: () => true, user: ref({ permissions: [] }) }) }
})

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/client')>()
  const { answer, answerRun } = await import('./cardFixtures')
  return { ...actual, api: { ...actual.api, get: async (path: string) => answer(path), post: async (path: string) => answerRun(path) } }
})

/** Codes keep their letters in Persian: they are what people type into other systems. */
const CODES = /(?<![A-Za-z])(?:MSISDN|IMSI|IMEI|TAC|SIM|eSIM|GSMA|GSM|LTE-M|LTE|VoLTE|IMS|NB-IoT|IoT|M2M|eUICC|ISO|HyperLogLog|CSV|API|SQM)(?![A-Za-z])/g

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Names stored as they came, shown as stored in either language - and what the API words itself until its text is
 * translated (doc 22, step 5): a risk list's reason, an Explorer column's catalogue name.
 */
const STORED: Record<string, RegExp> = {
  'device.top': /Samsung|Apple|Xiaomi|Huawei|Nokia/g,
  'device.distribution': /Mobile Phone\/Feature phone|Smartphone|Tablet/g,
  'device.newModels': /Samsung|Xiaomi|Galaxy A26|Redmi 15C/g,
  'change.vendorMovement': /Samsung|Apple|Xiaomi|Nokia/g,
  'risk.deviceTypes': /Mobile Phone\/Feature phone|Smartphone|Tablet/g,
  'risk.list': new RegExp(`${escaped(RISK_REASON)}|Samsung`, 'g'),
  'ops.recentImports': /SQM_\d+\.csv\.gz/g,
  'planning.iot': /Modem|Module/g,
  'planning.lifecycle': /Samsung|Xiaomi|Galaxy A12|Redmi 15C/g,
  'planning.brands': /Samsung|Xiaomi|Apple|Nokia/g,
  'tools.modelNetworkAge': /Samsung|Galaxy A26/g,
  'tools.explorerAggregate': /Vendor|count|Samsung|Apple/g,
}

/** A card's settings to start from where its default draws nothing to look at. */
const BASE: Record<string, Record<string, unknown>> = {
  'tools.modelNetworkAge': { tac: '35672854' },
}

/** A permission is a code too: identifier.reveal, risk.view. */
const PERMISSION = /(?<![A-Za-z])[a-z]+\.[a-z]+(?![A-Za-z])/g

function englishLeft(type: string, text: string): string[] {
  const left = text
    .replace(/[⁦-⁩]/g, '')
    .replace(STORED[type] ?? /$^/g, ' ')
    .replace(CODES, ' ')
    .replace(PERMISSION, ' ')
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
      ? { id: instance.id, type, status: 'ok', reason: null, data: data ?? snapshotOf(type, instance.config), asOf: '2026-10-06', notes: [], effective: {} }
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

/**
 * Every setting a card can be given: its presets, and under each way it can be shown, every choice of each list, each
 * switch the other way, and each list of choices whole and one at a time. A word may need two of them at once - the
 * vendor table's points are its table's under one ranking only.
 */
function settings(type: string): [string, Record<string, unknown>][] {
  const base = { ...defaultConfig(type), ...BASE[type] }
  const fields = Object.entries(CONTRACT.types[type]!.config)
  const all: [string, Record<string, unknown>][] = [['default', base]]
  for (const preset of getWidget(type)!.presets ?? []) all.push([`preset ${preset.key}`, { ...base, ...preset.config }])
  const display = CONTRACT.types[type]!.config['display']
  for (const shown of display?.values ?? [null]) {
    const under = shown === null ? base : { ...base, display: shown }
    const named = (name: string) => (shown === null ? name : `display=${shown}, ${name}`)
    if (shown !== null) all.push([named('as it is'), under])
    for (const [field, f] of fields) {
      if (field === 'display') continue
      if (f.kind === 'enum') for (const value of f.values ?? []) all.push([named(`${field}=${value}`), { ...under, [field]: value }])
      if (f.kind === 'bool') all.push([named(`${field}=${!base[field]}`), { ...under, [field]: !base[field] }])
      if (f.kind === 'enumList') {
        all.push([named(`${field}=all`), { ...under, [field]: [...(f.values ?? [])] }])
        for (const value of f.values ?? []) all.push([named(`${field}=${value}`), { ...under, [field]: [value] }])
      }
    }
  }
  // Each distinct setting once: several of the ways above arrive at the same one.
  const seen = new Set<string>()
  return all.filter(([, config]) => !seen.has(JSON.stringify(config)) && Boolean(seen.add(JSON.stringify(config))))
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

/** Which test is running: a sweep that ran out of time stops, rather than drawing on into the next test. */
let generation = 0

afterEach(() => {
  generation++
  i18n.global.locale.value = 'en'
  document.body.innerHTML = ''
})

describe('in Persian, every covered card', () => {
  // A case draws every distinct setting of its type, up to a few hundred states: under a second here, and once past the
  // 5 s default in the pipeline's image, with the rest of the suite running beside it (2026-12-10).
  it.each(COVERED)('%s says nothing in English but codes and stored names', { timeout: 60_000 }, async (type) => {
    i18n.global.locale.value = 'fa'
    const mine = generation
    const measures = (CONTRACT.types[type] as { measures?: string[] }).measures
    const english: string[] = []
    for (const mode of ['export', 'view'] as const)
      for (const includeUnknownDevice of [false, true])
        for (const countBy of measures?.length ? measures : ['bindings'])
          for (const [name, config] of settings(type)) {
            if (generation !== mine) return
            const wrapper = await draw(type, { mode, includeUnknownDevice, countBy, config })
            const words = [cardText(wrapper.element), ...drawn.flatMap(chartWords)].flatMap((text) => englishLeft(type, text))
            if (words.length) english.push(`${mode}, unknown ${includeUnknownDevice}, ${countBy}, ${name}: ${[...new Set(words)].join(' ')}`)
            wrapper.unmount()
          }
    expect(english).toEqual([])
  })
})

describe('in Persian, a card that runs on request', () => {
  it.each([
    ['risk.list', {}],
    ['risk.list', { view: 'dataQuality', thresholdOverride: 7 }],
    ['tools.explorerAggregate', { query: EXPLORER_QUERY, lastDays: 30 }],
    ['tools.explorerAggregate', { query: EXPLORER_QUERY, lastDays: 30, display: 'bar' }],
  ])('%s says nothing in English before and after its run but codes, stored names and the API\'s own words', async (type, config) => {
    i18n.global.locale.value = 'fa'
    const wrapper = await draw(type, { mode: 'view', config: { ...defaultConfig(type), ...config } })
    const before = englishLeft(type, cardText(wrapper.element))
    const run = wrapper.findAll('button').find((button) => button.text() === 'اجرا')!
    await run.trigger('click')
    for (let i = 0; i < 6; i++) await flushPromises()
    expect(wrapper.text()).toContain('اجرای دوباره')
    const after = [cardText(wrapper.element), ...drawn.flatMap(chartWords)].flatMap((text) => englishLeft(type, text))
    expect([...before, ...after]).toEqual([])
  })

  it.each([
    [{ rule: 'RepeatedSimChange7' }, 'risk.threshold.notCalibrated'],
    [{ thresholdOverride: 1 }, 'risk.threshold.belowFloor'],
  ])('the risk list refuses %o in Persian, and is not run', async (config, key) => {
    i18n.global.locale.value = 'fa'
    const wrapper = await draw('risk.list', { mode: 'view', config: { ...defaultConfig('risk.list'), ...config } })
    // The fixtures' floor is 3: an override of 1 asks for values from 2, which are never stored.
    expect(wrapper.find('[role=alert]').text()).toBe(i18n.global.t(key, { floor: '۳', least: '۲' }))
    expect(wrapper.findAll('button').find((button) => button.text() === 'اجرا')!.attributes('disabled')).toBeDefined()
    expect(englishLeft('risk.list', cardText(wrapper.element))).toEqual([])
  })

  it.each(['msisdn', 'imsi', 'relationships', 'tac'])(
    'the quick lookup for %s says nothing in English, in an export or on the page, before and after a wrong value',
    async (target) => {
      i18n.global.locale.value = 'fa'
      const config = { ...defaultConfig('tools.quickLookup'), target }
      const exported = await draw('tools.quickLookup', { config })
      const live = await draw('tools.quickLookup', { mode: 'view', config })
      const before = cardText(live.element)
      await live.find('input').setValue('12a')
      expect(live.find('p').text()).toBe(i18n.global.t(`dashboard.cards.quickLookup.${target}.hint`))
      const said = [cardText(exported.element), before, cardText(live.element)]
      expect(said.flatMap((text) => englishLeft('tools.quickLookup', text))).toEqual([])
    },
  )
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

  it.each([
    ['quality.feedTrend', 30],
    ['risk.distribution', 28],
    ['risk.simChangeEvidence', 32],
  ])('%s puts its legend where the line of reading ends, and its axis title on a row of its own', async (type, englishTop) => {
    await draw(type, { config: { ...defaultConfig(type), display: 'chart' } })
    expect(drawn.at(-1)!['legend']).toMatchObject({ top: 0, right: 0 })
    expect((drawn.at(-1)!['grid'] as { top: number }).top).toBe(englishTop)

    i18n.global.locale.value = 'fa'
    await draw(type, { config: { ...defaultConfig(type), display: 'chart' } })
    const option = drawn.at(-1)!
    const legend = option['legend'] as { left?: number; right?: number; data?: string[] }
    expect(legend.left).toBe(0)
    expect(legend.right).toBeUndefined()
    expect(legend.data).toEqual(list(option['series']).map((one) => one['name']).reverse())
    expect((option['grid'] as { top: number }).top).toBe(52)
  })

  it('writes counts in Persian digits and identifiers in Latin ones', async () => {
    i18n.global.locale.value = 'fa'
    const age = await draw('tools.modelNetworkAge', { mode: 'view', config: { tac: '35672854', showDetail: true } })
    expect(age.text()).toContain('35672854')
    expect(age.text()).toContain('در ۲۴۰ روز در داده ورودی آمده است')
    expect(age.text()).toContain('(در بارگذاری اولیه)')

    const workers = await draw('ops.workerHealth')
    expect(workers.text()).toContain('۱ پردازشگر فعال')
    expect(workers.text()).toContain('۱ در حال اجرا · ۳ در صف')

    const list = await draw('risk.list', { mode: 'view' })
    await list.findAll('button').find((button) => button.text() === 'اجرا')!.trigger('click')
    for (let i = 0; i < 6; i++) await flushPromises()
    expect(list.text()).toContain('432110000000001')
    expect(list.text()).toContain('۱۲۰ مورد فهرست شد، ۱۰۰ مورد نخست در دسترس است.')
  })

  it('names the initial dump where the figures come from it, before any daily file', async () => {
    i18n.global.locale.value = 'fa'
    const data = SNAPSHOTS['ops.freshness']!
    const card = await draw('ops.freshness', { data: { ...data, kpi: { ...data.kpi, deliveryDate: null } } })
    expect(card.text()).toContain('بارگذاری اولیه')
    expect(englishLeft('ops.freshness', cardText(card.element))).toEqual([])
  })

  it("names a level held by feed defects, and a rule's unit by its code", async () => {
    i18n.global.locale.value = 'fa'
    const overview = await draw('risk.overview')
    expect(overview.text()).toContain('ناهنجاری (کل فهرست)')
    expect(overview.text()).toContain('۵۰۰ مورد در ماه مرجع')
    const status = await draw('risk.status')
    expect(status.text()).toContain('سیم‌کارت (IMSI)')
    expect(status.text()).toContain('تعویض سیم‌کارت')
    expect(status.text()).not.toContain('SIMs (IMSIs)')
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
  it('says on the class mix by subscribers that one person is in each class they hold, and only then', async () => {
    // The shares are of the class counts and make a whole; Distribution's are of distinct subscribers (the owner, 2026-12-19).
    const note = 'someone with a phone and a tablet is counted in both, and the shares are of these counts, so they sum to 100%.'
    expect((await draw('device.classMix', { countBy: 'subscribers' })).text()).toContain(note)
    expect((await draw('device.classMix', { countBy: 'bindings' })).text()).not.toContain(note)
  })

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

describe('in English, the change, quality, risk, operations and tool cards', () => {
  // Their English was compared with main's in every state the fixtures draw, 992 of them, before this was written:
  // equal but for the vendor table's minus sign. What follows is what those states never reached.
  it('names one of anything as one', async () => {
    const freshness = await draw('ops.freshness', {
      data: { ...SNAPSHOTS['ops.freshness']!, freshness: [{ ...OPS_FRESHNESS[0]!, daysBehind: 1 }, FRESHNESS[1]!] },
    })
    expect(freshness.text()).toContain('1 day behind today')

    const version = await draw('ops.tacVersion', { data: { tacVersions: [{ ...TAC_VERSIONS[0]!, rowCount: 1 }] } })
    expect(version.text()).toContain('1 TAC · dataset of')

    const rowsRead = EXPLORER_RESULT.rowsRead
    EXPLORER_RESULT.rowsRead = 1
    try {
      const question = await draw('tools.explorerAggregate', { mode: 'view', config: { ...defaultConfig('tools.explorerAggregate'), query: EXPLORER_QUERY } })
      await question.findAll('button').find((button) => button.text() === 'Run')!.trigger('click')
      for (let i = 0; i < 6; i++) await flushPromises()
      expect(question.text()).toContain('Counts are exact. 1 row read in 1,840 ms (moderate).')
    } finally {
      EXPLORER_RESULT.rowsRead = rowsRead
    }

    const status = await draw('risk.status', {
      data: { status: { ...(SNAPSHOTS['risk.status']!.status), rules: [{ ...SNAPSHOTS['risk.status']!.status.rules[0]!, windowDays: 1, flaggedDays: ['2026-10-06'] }] } },
    })
    expect(status.text()).toContain('1 day to Oct 6, 2026')
    expect(status.text()).toContain('shifted IMEIs — 1 flagged day in the window')
  })

  it('keeps the superseded caption for a replaced day only', async () => {
    const job = IMPORT_PAGE.items[1]!
    const label = i18n.global.t('dashboard.cards.recentImports.superseded')
    const recent = async (sourceCode: string) => (await draw('ops.recentImports', {
      data: { page: { ...IMPORT_PAGE, items: [{ ...job, sourceCode }], total: 1 } },
    })).text()
    expect(await recent('TAC')).not.toContain(label)
    expect(await recent('SQM')).toContain(label)
  })

  it("names a state in the recent imports' caption as its badge names it", async () => {
    const recent = await draw('ops.recentImports', { config: { ...defaultConfig('ops.recentImports'), source: 'SQM', statuses: ['PartiallyCompleted', 'Failed'] } })
    expect(recent.text()).toContain('SQM files in states Partially completed, Failed, newest first.')
    const one = await draw('ops.recentImports', { config: { ...defaultConfig('ops.recentImports'), statuses: ['Failed'] } })
    expect(one.text()).toContain('Every source in state Failed, newest first.')
  })

  it("names what a device type is of by the API's basis, and a basis it does not know as the API wrote it", async () => {
    const sims = await draw('risk.deviceTypes')
    expect(sims.text()).toContain('by device type of the most frequent TAC in 20 days.')
    for (const [basis, words] of [
      ['handset', 'the handset.'],
      ['first TAC seen', 'the first TAC seen.'],
    ]) {
      const card = await draw('risk.deviceTypes', { data: { deviceTypes: { ...RISK_DEVICE_TYPES, basis } } })
      expect(card.text()).toContain(`by device type of ${words}`)
    }
  })

  it("keeps the space before a model's TAC, so the line copies and reads as one", async () => {
    const age = await draw('tools.modelNetworkAge', { mode: 'view', config: { tac: '35672854', showDetail: true } })
    expect(age.find('p').text()).toBe('Samsung Galaxy A26 · 35672854')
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

  it("words the period comparison's reason in the new language", async () => {
    const config = { ...defaultConfig('change.periodComparison'), baseline: 'custom', baselineFrom: null, baselineTo: null }
    const card = await draw('change.periodComparison', { mode: 'view', config })
    expect(card.text()).toContain('Set both baseline dates in the widget’s settings.')

    useAppearance().set('language', 'fa')
    await nextTick()
    expect(card.text()).toContain('هر دو تاریخ مبنا را در تنظیمات ابزارک تعیین کنید.')
  })

  it('keeps a legacy selection in two plots without editing its saved series', async () => {
    const series = ['added', 'removed', 'cumulative']
    await draw('change.daily', { config: { ...defaultConfig('change.daily'), series } })
    const plots = drawn.map(option => list(option['series']).map(s => s['name']))
    expect(plots).toContainEqual(['Added', 'Removed'])
    expect(plots).toContainEqual(['Estimated active bindings'])
    expect(series).toEqual(['added', 'removed', 'cumulative'])
  })

  it("redraws a chart's names in the new language", async () => {
    await draw('population.trend', { mode: 'view' })
    expect((drawn.at(-1)!['series'] as { name: string }[])[0]!.name).toBe('Estimated active bindings')

    useAppearance().set('language', 'fa')
    await nextTick()
    expect((drawn.at(-1)!['series'] as { name: string }[])[0]!.name).toBe('پیوندهای فعال (تخمینی)')
  })
})
