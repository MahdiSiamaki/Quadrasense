import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { ApiError } from '@/api/client'
import type { ImportEvent, ImportStatus } from '@/api/imports'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import CapabilityBars from '@/design-system/CapabilityBars.vue'
import CompositionBar from '@/design-system/CompositionBar.vue'
import DimensionTable from '@/design-system/DimensionTable.vue'
import EventTimeline from '@/design-system/EventTimeline.vue'
import KpiCard from '@/design-system/KpiCard.vue'
import Modal from '@/design-system/Modal.vue'
import Pagination from '@/design-system/Pagination.vue'
import ProgressBar from '@/design-system/ProgressBar.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { definitions as operations } from '@/features/dashboard/widgets/operations'
import { i18n } from '@/i18n'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'
import { stageLabel } from '@/lib/import-estimate'

/*
  The words the shared components say themselves, in both languages (docs/architecture/22-internationalization.md,
  step 3). English is what it was before they were translated.
*/

beforeEach(() => {
  i18n.global.locale.value = 'en'
})

afterEach(() => {
  i18n.global.locale.value = 'en'
})

const persian = () => {
  i18n.global.locale.value = 'fa'
}

/** As read: the isolates a browser does not show taken out, and runs of space made one. */
const read = (text: string | undefined) => (text ?? '').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()

describe('the four states', () => {
  const boundary = (props: Partial<InstanceType<typeof AsyncBoundary>['$props']>) =>
    mount(AsyncBoundary, { props: { isLoading: false, isError: false, ...props } })
  const refused = new ApiError(500, {}, 'abc-123')
  /** The lines of an error, and its button. */
  const lines = (error: unknown) => boundary({ isError: true, error }).findAll('p, button').map((e) => read(e.text()))

  it('say what is happening in English', () => {
    expect(read(boundary({ isLoading: true }).text())).toBe('Loading')
    expect(read(boundary({ isEmpty: true }).text())).toBe('No data for the current filters.')
    expect(lines(refused)).toEqual(['Request failed', 'Reference: abc-123', 'Try again'])
    expect(lines(new Error('x'))).toEqual(['Something went wrong', 'Try again'])
  })

  it('and in Persian', () => {
    persian()
    expect(read(boundary({ isLoading: true }).text())).toBe('در حال دریافت داده')
    expect(read(boundary({ isEmpty: true }).text())).toBe('با فیلترهای فعلی داده‌ای نیست.')
    expect(lines(refused)).toEqual(['درخواست انجام نشد', 'شناسه پیگیری: abc-123', 'تلاش دوباره'])
    expect(lines(new Error('x'))).toEqual(['مشکلی پیش آمد', 'تلاش دوباره'])
  })

  it('keep what the API says of an error in its own order, and its reference left to right', () => {
    persian()
    const error = new ApiError(409, { title: 'Already there.', detail: 'Choose another name.' }, 'abc-123')
    const w = boundary({ isError: true, error })
    expect(w.findAll('bdi').map((b) => b.text())).toEqual(['Already there.', 'Choose another name.', 'abc-123'])
    expect(w.findAll('bdi')[2]!.attributes('dir')).toBe('ltr')
  })

  it('say the page own words for nothing, when it has them', () => {
    expect(boundary({ isEmpty: true, emptyMessage: 'No users.' }).text()).toBe('No users.')
  })
})

describe('paging', () => {
  const paging = (props: { page: number; pageSize: number; total: number }) => mount(Pagination, { props })
  const controls = (w: ReturnType<typeof paging>) => w.findAll('nav > *').map((e) => read(e.text()))

  it('says the range and the total in English', () => {
    const w = paging({ page: 2, pageSize: 25, total: 1312 })
    expect(read(w.find('p').text())).toBe('26–50 of 1,312')
    expect(w.find('p span').text()).toBe('26–50')
    expect(controls(w)).toEqual(['Previous', '2 / 53', 'Next'])
    expect(w.find('nav').attributes('aria-label')).toBe('Pagination')
    expect(paging({ page: 1, pageSize: 25, total: 0 }).find('p').text()).toBe('No results')
  })

  it('and in Persian, in Persian digits, the range still set apart', () => {
    persian()
    const w = paging({ page: 2, pageSize: 25, total: 1312 })
    expect(read(w.find('p').text())).toBe('۲۶ تا ۵۰ از ۱٬۳۱۲')
    expect(w.find('p span').text()).toBe('۲۶ تا ۵۰')
    expect(controls(w)).toEqual(['قبلی', 'صفحه ۲ از ۵۳', 'بعدی'])
    expect(w.find('nav').attributes('aria-label')).toBe('صفحه‌بندی')
    expect(paging({ page: 1, pageSize: 25, total: 0 }).find('p').text()).toBe('نتیجه‌ای نیست')
  })
})

it('a dialog names its close button in either language', () => {
  const close = () => mount(Modal, { props: { open: false, title: 'x' } }).find('header button').attributes('aria-label')
  expect(close()).toBe('Close')
  persian()
  expect(close()).toBe('بستن')
})

describe('the timeline of an import', () => {
  const event = (more: Partial<ImportEvent>): ImportEvent => ({
    occurredAt: '2026-03-01T08:00:00Z',
    severity: 'info',
    stage: 'AGGREGATING',
    message: 'Done.',
    detailJson: null,
    ...more,
  })
  const timeline = (events: ImportEvent[]) => mount(EventTimeline, { props: { events } })

  it('names its stages and its controls in English', async () => {
    const w = timeline([event({ detailJson: '{"a":1}' })])
    expect(read(w.text())).toContain('Aggregating')
    expect(w.find('button').text()).toBe('Show detail')
    await w.find('button').trigger('click')
    expect(w.find('button').text()).toBe('Hide detail')
    expect(timeline([]).text()).toBe('No events recorded yet.')
  })

  it('and in Persian, with what the worker wrote kept in its own order', async () => {
    persian()
    const w = timeline([event({ detailJson: '{"a":1}' })])
    expect(read(w.text())).toContain('تجمیع')
    expect(w.find('button').text()).toBe('نمایش جزئیات')
    await w.find('button').trigger('click')
    expect(w.find('button').text()).toBe('پنهان کردن جزئیات')
    expect(w.find('p bdi').text()).toBe('Done.')
    expect(timeline([]).text()).toBe('هنوز رویدادی ثبت نشده است.')
  })

  it('shows a stage this build does not know by its own name', () => {
    expect(stageLabel('REINDEXING')).toBe('Reindexing')
    persian()
    expect(stageLabel('REINDEXING')).toBe('Reindexing')
  })
})

describe('an import status', () => {
  const statuses = Object.keys(en.imports.status) as ImportStatus[]
  const badge = (status: ImportStatus) => mount(StatusBadge, { props: { status } }).text()

  it('is in words in both languages, all seventeen', () => {
    expect(statuses).toHaveLength(17)
    expect(statuses.map(badge)).toEqual(Object.values(en.imports.status))
    expect(badge('PartiallyCompleted')).toBe('Partially completed')
    persian()
    expect(statuses.map(badge)).toEqual(Object.values(fa.imports.status))
    expect(badge('Failed')).toBe('ناموفق')
  })

  it('that this build does not know shows as it came, never as a key', () => {
    expect(badge('Paused' as ImportStatus)).toBe('Paused')
    persian()
    expect(badge('Paused' as ImportStatus)).toBe('Paused')
  })

  it('names the recent imports widget choices in the language read in, not the one the page loaded in', () => {
    // A function, asked each time a choice is drawn: the statuses come from the contract, in its order.
    const recent = operations.find((d) => d.type === 'ops.recentImports')!
    const name = (recent.fields as Record<string, { options?: unknown }>)['statuses']!.options as (status: string) => string
    expect(name('Failed')).toBe('Failed')
    persian()
    expect(name('Failed')).toBe('ناموفق')
  })
})

describe('a headline figure', () => {
  const card = (props: Partial<InstanceType<typeof KpiCard>['$props']>) =>
    mount(KpiCard, { props: { label: 'SIMs', value: 125_939_523, definition: 'All of them.', article: 'metric-kpi', ...props } })

  it('keeps the exact figure behind it, in English', () => {
    const w = card({})
    // R26: the definition and the exact figure are in the help tip (KpiHelp.spec.ts), never a native title.
    expect(w.attributes('title')).toBeUndefined()
    expect(w.find('button').attributes('aria-label')).toBe('About SIMs')
    expect(card({ percent: true, value: 99.95 }).find('.kpi-value').text()).toBe('100.0%')
    expect(card({ percent: true, value: 0.01 }).find('.kpi-value').text()).toBe('0.0%')
  })

  it('and in Persian, in Persian digits', () => {
    persian()
    const w = card({})
    expect(w.attributes('title')).toBeUndefined()
    expect(w.find('button').attributes('aria-label')).toBe('درباره SIMs')
    expect(card({ percent: true, value: 99.95 }).find('.kpi-value').text()).toBe('۱۰۰٫۰٪')
  })

  it('has its unit in a smaller word in Persian, where the whole would not fit the card, and as a letter in English', () => {
    const figure = (props: Parameters<typeof card>[0] = {}) => card(props).find('.kpi-value')
    expect(figure().text()).toBe('125.9M')
    expect(figure().find('span').exists()).toBe(false)

    persian()
    expect(figure().text()).toBe('۱۲۵٫۹ میلیون')
    expect(figure().get('span').text()).toBe('میلیون')
    expect(figure().get('span').classes()).toContain('text-sm')
    expect(figure({ value: 4700 }).text()).toBe('۴٫۷ هزار')
    expect(figure({ format: 'full' }).text()).toBe('۱۲۵٬۹۳۹٬۵۲۳')
    expect(figure({ value: null }).text()).toBe('—')
    for (const props of [{ value: 940 }, { percent: true, value: 12.3 }, { format: 'full' as const }]) expect(figure(props).find('span').exists()).toBe(false)
  })
})

it('a group with no value starts with a Persian letter in Persian: its isolate takes its direction from the first one', () => {
  for (const label of Object.values(fa.buckets)) expect(label).toMatch(/^\(?\p{Script=Arabic}/u)
})

describe('a ranked table', () => {
  const rows = [
    { key: 'Galaxy S24+', count: 3000, percent: 75 },
    { key: '(unknown device)', count: 1000, percent: 25 },
  ]
  const table = (props: Partial<InstanceType<typeof DimensionTable>['$props']> = {}) =>
    mount(DimensionTable, { props: { rows, header: 'Model', ...props } })
  const heads = (w: ReturnType<typeof table>) => w.findAll('th').map((h) => h.text())
  const cells = (w: ReturnType<typeof table>) => w.findAll('td').map((d) => read(d.text()))

  it('heads its columns and names its groups in English', () => {
    expect(heads(table())).toEqual(['Model', 'bindings', 'Share'])
    expect(heads(table({ unit: 'IMEIs' }))).toEqual(['Model', 'IMEIs', 'Share'])
    expect(cells(table())).toEqual(['Galaxy S24+', '3,000', '75.00%', '(unknown device)', '1,000', '25.00%'])
  })

  it('and in Persian', () => {
    persian()
    expect(heads(table())).toEqual(['Model', 'پیوندها', 'سهم'])
    expect(cells(table())).toEqual(['Galaxy S24+', '۳٬۰۰۰', '۷۵٫۰۰٪', '(دستگاه ناشناس)', '۱٬۰۰۰', '۲۵٫۰۰٪'])
  })

  it('isolates every name, so the plus of "Galaxy S24+" stays at its end', () => {
    persian()
    expect(table().findAll('td bdi').map((b) => b.text())).toEqual(['Galaxy S24+', '(دستگاه ناشناس)'])
    expect(table({ selectable: false }).findAll('td bdi')).toHaveLength(2)
  })

  it('drills by the key the data has, whatever the row is called', async () => {
    persian()
    const w = mount(DimensionTable, { props: { rows: [{ key: '(not stated)', count: 1, percent: 100 }], header: 'x' } })
    expect(w.find('button').text()).toBe('(ذکر نشده)')
    await w.find('button').trigger('click')
    expect(w.emitted('select')).toEqual([['(not stated)']])
  })
})

describe('the composition bar', () => {
  const data = [
    { key: 'Smartphone', count: 90, percent: 90 },
    { key: 'Other', count: 10, percent: 10 },
  ]
  const bar = () => mount(CompositionBar, { props: { data } })

  it('names its parts in English', () => {
    expect(bar().find('[role="img"]').attributes('aria-label')).toBe('Smartphone 90.0%, Other 10.0%')
    expect(bar().findAll('li').map((l) => read(l.text()))).toEqual(['Smartphone90.0%', 'Other10.0%'])
  })

  it('and the part that is everything else in Persian', () => {
    persian()
    expect(bar().find('[role="img"]').attributes('aria-label')).toBe('Smartphone ۹۰٫۰٪، سایر ۱۰٫۰٪')
    expect(bar().findAll('[title]').map((s) => s.attributes('title'))).toEqual(['Smartphone: ۹۰ (۹۰٫۰۰٪)', 'سایر: ۱۰ (۱۰٫۰۰٪)'])
  })
})

describe('the capability bars', () => {
  const data = [
    { capability: 'LTE', supported: 1234, unsupported: 0, unknown: 0, percentOfAssessable: 60, percentOfAll: 60, coveragePercent: 20 },
  ]
  const bars = () => mount(CapabilityBars, { props: { data } })

  it('say what the figures are of, in English', () => {
    const w = bars()
    expect(read(w.text())).toBe(
      'LTE60.0%1,234 devicesOnly 20.00% of the base can be assessed for this — treat the percentage as indicative, not representative.' +
        'Percentages are of devices whose capability is known. These categories overlap: one handset can appear in several, so they do not sum to 100%.',
    )
    expect(w.find('[role="img"]').attributes('aria-label')).toBe('LTE: 60.0% of assessable devices')
  })

  it('and in Persian', () => {
    persian()
    const w = bars()
    expect(read(w.text())).toContain('۱٬۲۳۴ دستگاه')
    expect(read(w.text())).toContain('فقط ۲۰٫۰۰٪ از جمعیت')
    expect(w.find('[role="img"]').attributes('aria-label')).toBe('LTE: ۶۰٫۰٪ از دستگاه‌های قابل ارزیابی')
  })

  it('fill along the way the page reads', () => {
    expect(bars().find('[role="img"] > div').attributes('style')).toContain('calc(-40% * var(--flow)) 0')
  })
})

describe('a progress bar', () => {
  const bar = (percent: number | null) => mount(ProgressBar, { props: { percent } })

  it('says how far in either language, to one decimal', () => {
    expect(bar(12.345).text()).toBe('12.3%')
    expect(bar(null).find('[role="progressbar"]').attributes('aria-label')).toBe('Progress')
    persian()
    expect(bar(12.345).text()).toBe('۱۲٫۳٪')
    expect(bar(null).find('[role="progressbar"]').attributes('aria-label')).toBe('پیشرفت')
  })

  it('fills along the way the page reads', () => {
    expect(bar(75).find('[role="progressbar"] span').attributes('style')).toContain('calc(-25% * var(--flow)) 0')
    expect(bar(null).find('[role="progressbar"] span').classes()).toContain('start-0')
  })
})
