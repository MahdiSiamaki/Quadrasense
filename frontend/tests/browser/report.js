// No API, login, canvas mock or extra test dependency. This check needs browser layout.
import { createApp, h, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { toBlob } from 'html-to-image'
import { i18n } from '@/i18n'
import '@/design-system/tokens.css'
import '@/design-system/fonts.css'
import '@/design-system/appearance.css'
import ReportView from '@/features/dashboard/components/ReportView.vue'
import { VISIBLE_ROWS } from '@/features/dashboard/composables/wholeRows'
import { defaultConfig, typeSpec } from '@/features/dashboard/registry/contract'
import { fitReport, imagePages, showImagePage } from '@/features/dashboard/composables/reportFit'
import { EXPORT_PIXEL_RATIO } from '@/lib/report-mode'
import { SNAPSHOTS } from '../unit/features/dashboard/cardFixtures'

const root = document.documentElement
const language = new URLSearchParams(location.search).get('lang') === 'fa' ? 'fa' : 'en'
root.lang = i18n.global.locale.value = language
root.dir = language === 'fa' ? 'rtl' : 'ltr'
const output = document.querySelector('output')
let app

const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
function check(value, reason) {
  if (!value) throw new Error(reason)
}

async function mount(types, variant, counts = [], pages = [], index = 0) {
  app?.unmount()
  const widgets = types.map((type, i) => ({
    id: 'w_test000' + i, type, configVersion: typeSpec(type).configVersion, title: null, subtitle: null,
    config: { ...defaultConfig(type), ...(counts[i] ? { display: 'table' } : {}) },
    overrides: {}, layout: { x: (i % 2) * 6, y: Math.floor(i / 2) * 8, w: 6, h: 8 },
  }))
  const data = widgets.map(({ id, type }, i) => {
    const data = structuredClone(SNAPSHOTS[type])
    if (counts[i]) {
      data.feedQuality.days = Array.from({ length: counts[i] }, (_, j) => ({
        ...data.feedQuality.days[0], date: new Date(Date.UTC(2026, 0, 1 + j)).toISOString().slice(0, 10),
      }))
    }
    return { id, type, status: 'ok', data, reason: null, effective: {}, asOf: '2026-10-06', notes: [] }
  })
  const props = {
    name: 'Report', variant, snapshot: { preparedAt: '2026-10-30T00:00:00Z', widgets: data },
    definition: { defaults: { range: 'all', countBy: 'bindings', includeUnknownDevice: false }, widgets },
    urlLens: {}, widgetIds: pages[index]?.ids ?? widgets.map(w => w.id), showUnavailable: true,
    page: { index: index + 1, count: pages.length || 1 },
  }
  app = createApp({ render: () => h(ReportView, props) })
  app.use(createPinia()).use(i18n).use(VueQueryPlugin)
  app.provide(VISIBLE_ROWS, new Map(widgets.map((w, i) => [w.id, counts[i] ?? 5])))
  app.mount('main')
  await nextTick()
  await frame()
  await document.fonts.ready
  const report = document.querySelector('.report-view')
  if (pages.length) showImagePage(report, pages[index])
  fitReport(report)
  await frame()
  return report
}

function visibleDays(report, index) {
  return [...report.querySelectorAll(`[data-widget-id="w_test000${index}"] tbody tr`)]
    .filter(row => row.getBoundingClientRect().height > 0).map(row => row.cells[0].innerText)
}

async function run() {
  const print = await mount(['change.daily', 'population.trend', 'risk.distribution'], 'print')
  check(print.textContent.includes(language === 'fa' ? 'مخدوش' : 'distorted'), 'Missing warning')
  check(!/hover |نشانگر/.test(print.textContent) && !print.querySelector('details'), 'Live instruction on paper')
  check(print.querySelectorAll('canvas').length >= 3, 'Missing plot')

  const counts = [247, 193]
  const types = counts.map(() => 'quality.feedTrend')
  const original = await mount(types, 'image', counts)
  const expected = counts.map((n, i) => {
    const days = visibleDays(original, i)
    check(new Set(days).size === n, 'Short source table')
    return days
  })
  const pages = imagePages(original, 7000)
  check(pages.length > 1, 'Expected continuation')
  const seen = counts.map(() => [])
  const dimensions = []
  for (const [index] of pages.entries()) {
    output.textContent = 'PNG ' + (index + 1)
    const report = await mount(types, 'image', counts, pages, index)
    counts.forEach((_, i) => seen[i].push(...visibleDays(report, i)))
    check(report.scrollHeight * EXPORT_PIXEL_RATIO <= 16384, 'Canvas limit')
    const blob = await toBlob(report, { pixelRatio: EXPORT_PIXEL_RATIO, backgroundColor: '#ffffff', cacheBust: true })
    // Inspect PNG IHDR without allocating another full bitmap.
    const header = new DataView(await blob.slice(0, 24).arrayBuffer())
    const width = header.getUint32(16)
    const height = header.getUint32(20)
    check(header.getUint32(0) === 0x89504e47 && width === 2400 && height === report.scrollHeight * EXPORT_PIXEL_RATIO, 'Resized PNG')
    dimensions.push([width, height])
  }
  check(JSON.stringify(expected) === JSON.stringify(seen), 'Missing, repeated or reordered row')
  output.textContent = JSON.stringify({ language, counts, dimensions })
  root.dataset.outcome = 'pass'
}

run().catch(error => {
  output.textContent = error.message
  root.dataset.outcome = 'fail'
})
