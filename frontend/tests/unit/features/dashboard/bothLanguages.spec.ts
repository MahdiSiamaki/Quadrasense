import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, type Component, type PropType } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { notifyManager, QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api, ApiError } from '@/api/client'
import { RULE_TITLES } from '@/api/risk'
import { i18n } from '@/i18n'
import type { DashboardDetail, DashboardGrants, DashboardList, DashboardSnapshot, DashboardSummary } from '@/api/dashboards'
import DashboardPage from '@/features/dashboard/DashboardPage.vue'
import ActionMenu from '@/features/dashboard/components/ActionMenu.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import AddWidgetDialog from '@/features/dashboard/components/AddWidgetDialog.vue'
import ConfigForm from '@/features/dashboard/components/ConfigForm.vue'
import ConfirmDialog from '@/features/dashboard/components/ConfirmDialog.vue'
import ConflictDialog from '@/features/dashboard/components/ConflictDialog.vue'
import DashboardSettingsDialog from '@/features/dashboard/components/DashboardSettingsDialog.vue'
import DashboardSwitcher from '@/features/dashboard/components/DashboardSwitcher.vue'
import DeleteDialog from '@/features/dashboard/components/DeleteDialog.vue'
import ExportDialog from '@/features/dashboard/components/ExportDialog.vue'
import ViewBar from '@/features/dashboard/components/ViewBar.vue'
import NameDialog from '@/features/dashboard/components/NameDialog.vue'
import ReportView from '@/features/dashboard/components/ReportView.vue'
import ShareDialog from '@/features/dashboard/components/ShareDialog.vue'
import WidgetErrorBoundary from '@/features/dashboard/components/WidgetErrorBoundary.vue'
import WidgetHost from '@/features/dashboard/components/WidgetHost.vue'
import WidgetAbout from '@/features/dashboard/components/WidgetAbout.vue'
import { allWidgets, getWidget } from '@/features/dashboard/registry'
import { CONTRACT, defaultConfig } from '@/features/dashboard/registry/contract'
import { TEMPLATES } from '@/features/dashboard/templates'
import { devicePopulation } from '@/features/dashboard/templates/devicePopulation'
import type { DashboardDefinition, WidgetInstance } from '@/features/dashboard/types/definition'

/*
  The dashboard's frame - the page around the cards, its dialogs, the lens bar, the switcher, a card's frame and its
  menu, the report an export draws - in both languages (docs/architecture/22-internationalization.md, step 4).

  Its English was compared with main's state by state before it was merged, and is what it was but for the changes
  the pull request lists; the ones a reader would notice are pinned at the end. On a Persian page only names, codes and
  what the server says are in Latin letters. What is inside a card - its figures, its field labels, the catalogue's
  descriptions - is the next step, and is left out here: a card's body is not drawn, or not read.
*/

const denied = vi.hoisted(() => new Set<string>())
vi.mock('@/features/auth/useAuth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/auth/useAuth')>()
  return { ...actual, useAuth: () => ({ can: (p: string) => !denied.has(p) }) }
})

enableAutoUnmount(afterEach)
// Answers reach a part at once rather than on a timer.
notifyManager.setScheduler(queueMicrotask)

const never = () => new Promise<never>(() => {})

beforeEach(() => {
  i18n.global.locale.value = 'en'
  setActivePinia(createPinia())
  // Nothing leaves the test: a request a case does not answer waits for ever.
  vi.stubGlobal('fetch', vi.fn(never))
  for (const verb of ['get', 'post', 'put', 'delete', 'download'] as const) vi.spyOn(api, verb).mockImplementation(never)
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T12:00:00Z') })
})

afterEach(() => {
  i18n.global.locale.value = 'en'
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  denied.clear()
  document.body.replaceChildren()
})

async function settle() {
  for (let i = 0; i < 8; i++) await flushPromises()
}

// ---------------------------------------------------------------------------------------------- reading

const SPOKEN = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt']

/** All a person is told, in order: the text, and what is only heard or shown on hover. */
function said(root: Node = document.body): string {
  const found: string[] = []
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) found.push(node.textContent ?? '')
    if (node.nodeType === Node.ELEMENT_NODE) {
      for (const name of SPOKEN) {
        const value = (node as Element).getAttribute(name)
        if (value) found.push(` ${value} `)
      }
    }
    node.childNodes.forEach(visit)
  }
  visit(root)
  return found.join(' ').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()
}

/** What the cases themselves name or serve: a person's names and words, and the server's sentences. */
const THEIRS = [
  'What the night shift watches', 'Operations', 'Night shift', 'Risk review', 'Finance', 'Sam Rivers', 'Ana Ruiz',
  'ana.ruiz', 's.rivers', 'Analysts', 'Supervisors', 'Samsung', 'Apple', 'Android', 'Smartphone', 'My vendors',
  'The disk is full.', 'Internal Server Error', 'Too many widgets.',
  'Failed to fetch', 'Me', 'zzzz',
]
/** Codes and names that are Latin in either language (the glossary's "Kept in English", and products' own names). */
const CODES =
  /\b(?:[a-z]+(?:\.[a-zA-Z]+)+|MSISDN|IMSI|IMEI|TAC|SIM|eSIM|GSMA|LTE|VoLTE|IMS|IoT|iOS|ISO|SQM|HyperLogLog|Smartphone|Tablet|CSV|PNG|PDF|JSON|Ctrl|Z|Quadrasense)\b/g

/** The Latin words on a Persian page that are neither a name nor a code. */
function english(text: string): string[] {
  let left = text
  for (const name of [...THEIRS].sort((a, b) => b.length - a.length)) left = left.split(name).join(' ')
  return left.replace(CODES, ' ').match(/[A-Za-z]{2,}/g) ?? []
}

function inPersian(name: string, run: () => Promise<unknown>) {
  it(name, async () => {
    i18n.global.locale.value = 'fa'
    await run()
    const text = said()
    // Two marks directly inside each other tear the words between them in the product's Persian typeface.
    expect(document.body.innerHTML).not.toMatch(/\u2068\u2068/)
    // Something was said, and in Persian: a part that drew nothing would say no English either.
    expect(text).toMatch(/[\u0600-\u06ff]{3}/)
    expect(english(text)).toEqual([])
  })
}

/** Every menu's name and items, as their props carry them: a closed menu draws none of it. */
function menus(w: VueWrapper): string {
  return w
    .findAllComponents(ActionMenu)
    .map((m) => {
      const p = m.props() as { label: string; text?: string; items: { label: string; hint?: string }[] }
      return [p.label, p.text ?? '', ...p.items.flatMap((i) => [i.label, i.hint ?? ''])].join(' ')
    })
    .join(' ')
}

/** Every name kept in its own direction: a <bdi>'s text, or what isolates enclose in a text or an attribute. */
function isolatedNames(root: Element = document.body): string[] {
  const names = [...root.querySelectorAll('bdi')].map((b) => (b.textContent ?? '').trim())
  const texts: string[] = []
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) texts.push(node.textContent ?? '')
    if (node.nodeType === Node.ELEMENT_NODE) for (const name of SPOKEN) texts.push((node as Element).getAttribute(name) ?? '')
    node.childNodes.forEach(visit)
  }
  visit(root)
  for (const text of texts) for (const match of text.matchAll(/\u2068([^\u2069]*)\u2069/g)) names.push(match[1]!.trim())
  return names
}

function button(w: VueWrapper, label: string) {
  const found = w.findAll('button').find((b) => b.text().trim() === label)
  if (!found) throw new Error(`no "${label}" button`)
  return found
}

// ---------------------------------------------------------------------------------------------- fixtures

const definition: DashboardDefinition = JSON.parse(JSON.stringify(devicePopulation.definition))
const access = { level: 'owner', canEdit: true, canShare: true, canDelete: true, canDuplicate: true, canExportData: true } as const
const limits = {
  maxWidgets: 24,
  maxNameLength: 120,
  maxDescriptionLength: 1000,
  maxTitleLength: 80,
  maxSubtitleLength: 120,
  maxWidgetConfigBytes: 8192,
  maxDefinitionBytes: 262144,
  maxGrants: 100,
}
const other = { id: 2, displayName: 'Sam Rivers' }

function detail(patch: Partial<DashboardDetail> = {}): DashboardDetail {
  return {
    id: 7,
    name: 'Operations',
    description: 'What the night shift watches',
    owner: { id: 1, displayName: 'Me' },
    definition,
    schemaVersion: 1,
    revision: 3,
    sourceTemplate: null,
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
    updatedBy: null,
    access,
    isFavorite: false,
    isDefault: false,
    grantCount: 0,
    ...patch,
  }
}

function summary(id: number, name: string, patch: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    id,
    name,
    description: '',
    owner: { id: 1, displayName: 'Me' },
    access,
    isShared: false,
    isFavorite: false,
    isDefault: false,
    revision: 1,
    widgetCount: 6,
    updatedAt: '2026-11-20T08:00:00Z',
    ...patch,
  }
}

function list(patch: Partial<DashboardList> = {}): DashboardList {
  return {
    mine: [summary(7, 'Operations', { isFavorite: true }), summary(8, 'Night shift', { isShared: true, isDefault: true })],
    sharedWithMe: [summary(9, 'Risk review', { owner: other, access: { ...access, level: 'viewer', canEdit: false } })],
    others: null,
    default: { dashboardId: 8, templateKey: null },
    limits,
    ...patch,
  }
}

function widget(type: string, patch: Partial<WidgetInstance> = {}): WidgetInstance {
  return {
    id: 'w_test0001',
    type,
    configVersion: CONTRACT.types[type]?.configVersion ?? 1,
    title: null,
    subtitle: null,
    config: CONTRACT.types[type] ? defaultConfig(type) : {},
    overrides: {},
    layout: { x: 0, y: 0, w: 6, h: 6 },
    ...patch,
  } as WidgetInstance
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

async function put(component: Component, props: Record<string, unknown>, slots?: Record<string, unknown>) {
  const w = mount(component as never, {
    props,
    slots: slots as never,
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client() }]] },
  })
  await settle()
  return w
}

/** A dialog opened the way the page opens one: mounted closed, then opened. */
async function dialog(component: Component, props: Record<string, unknown>) {
  const w = await put(component, { ...props, open: false })
  await w.setProps({ open: true })
  await settle()
  return w
}

function answers(handler: (path: string) => unknown) {
  vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
    const reply = handler(path)
    if (reply instanceof Error) throw reply
    return reply as never
  })
}

// ---------------------------------------------------------------------------------------------- the page

const Grid = defineComponent({
  name: 'DashboardGrid',
  props: { widgets: { type: Array as PropType<WidgetInstance[]>, required: true }, editable: Boolean },
  emits: ['commit', 'columns'],
  setup(props, { slots }) {
    return () => h('div', props.widgets.map((w) => slots.item?.({ widget: w, columns: 12 })))
  },
})

const Host = defineComponent({
  name: 'WidgetHost',
  props: { widget: { type: Object as PropType<WidgetInstance>, required: true }, full: Boolean },
  emits: ['action'],
  setup(props) {
    return () => h('div', { 'data-widget-id': props.widget.id })
  },
})

function serves(one: DashboardDetail | Error, more: Partial<DashboardList> = {}) {
  return (path: string) => (path === '/api/v1/dashboards' ? list(more) : path === '/api/v1/dashboards/7' ? one : [])
}

async function page(at: string, handler: (path: string) => unknown = serves(detail())) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'dashboard', component: DashboardPage },
      { path: '/dashboards/:id(\\d+)', name: 'dashboard-view', component: DashboardPage },
      { path: '/dashboards/templates/:key', name: 'dashboard-template', component: DashboardPage },
    ],
  })
  answers(handler)
  await router.push(at)
  await router.isReady()
  const w = mount(DashboardPage, {
    attachTo: document.body,
    global: {
      plugins: [router, [VueQueryPlugin, { queryClient: client() }]],
      stubs: {
        DashboardGrid: Grid,
        WidgetHost: Host,
        ViewBar: true,
        AddWidgetDialog: true,
        ShareDialog: true,
        ExportDialog: true,
        DashboardSettingsDialog: true,
        ConflictDialog: true,
        DeleteDialog: true,
        ConfirmDialog: true,
        NameDialog: true,
      },
    },
  })
  await settle()
  return w
}

async function editing(w: VueWrapper) {
  await button(w, i18n.global.t('actions.edit')).trigger('click')
  await settle()
  return w
}

describe('the page, in Persian', () => {
  const viewer = { ...access, level: 'viewer', canEdit: false, canShare: false, canDelete: false, canExportData: false } as const
  const states: Array<[string, string, ((path: string) => unknown)?, (() => void)?]> = [
    ['the default template at /', '/', serves(detail(), { default: { dashboardId: null, templateKey: null } })],
    ...TEMPLATES.map((t) => [`the ${t.key} template`, `/dashboards/templates/${t.key}`] as [string, string]),
    ['a template with widgets the person may not use', '/dashboards/templates/security-risk', undefined, () => denied.add('risk.view')],
    ["the owner's private dashboard", '/dashboards/7'],
    ['a shared favourite that opens at /', '/dashboards/7', serves(detail({ grantCount: 2, isFavorite: true, isDefault: true }), { default: { dashboardId: 7, templateKey: null } })],
    ["somebody else's, to edit", '/dashboards/7', serves(detail({ owner: other, access: { ...access, level: 'editor', canShare: false, canDelete: false } }))],
    ["somebody else's, to view", '/dashboards/7', serves(detail({ owner: other, access: viewer }))],
    ["somebody else's, as administrator", '/dashboards/7', serves(detail({ owner: other, access: { ...access, level: 'manager' } }))],
    ['one that is gone', '/dashboards/7', serves(new ApiError(404, { title: 'Not Found' }, null))],
    ['one the server failed on', '/dashboards/7', serves(new ApiError(500, { title: 'Internal Server Error', detail: 'The disk is full.' }, null))],
    ['one that could not be reached', '/dashboards/7', serves(new TypeError('Failed to fetch'))],
    ['a template that does not exist', '/dashboards/templates/nope'],
    ['an empty one', '/dashboards/7', serves(detail({ definition: { ...definition, widgets: [] } }))],
    ['an empty one, to view', '/dashboards/7', serves(detail({ definition: { ...definition, widgets: [] }, access: viewer }))],
  ]
  for (const [name, at, handler, before] of states) {
    inPersian(name, async () => {
      before?.()
      const w = await page(at, handler)
      expect(english(menus(w))).toEqual([])
    })
  }

  inPersian('being edited, after a card was removed', async () => {
    const w = await editing(await page('/dashboards/7'))
    w.findAllComponents(Host)[0]!.vm.$emit('action', 'remove')
    await settle()
    expect(english(menus(w))).toEqual([])
  })

  inPersian('an empty one, being edited', async () => {
    await editing(await page('/dashboards/7', serves(detail({ definition: { ...definition, widgets: [] } }))))
  })

  it('keeps the names it shows in their own direction', async () => {
    i18n.global.locale.value = 'fa'
    const w = await page('/dashboards/7', serves(detail({ owner: other, access: { ...access, level: 'editor', canShare: false, canDelete: false } })))
    const isolated = isolatedNames()
    expect(isolated).toContain('Operations')
    expect(isolated).toContain('Sam Rivers')
  })

  it('keeps the identifiers of a binding on one line', async () => {
    // A run read from the left that wraps on a Persian line ends the line in "(+" and starts the next with "IMEI)":
    // a phone's width showed it until 2026-12-05.
    i18n.global.locale.value = 'fa'
    const w = await page('/dashboards/7')
    // The sentence is the page header's help since W5, read on request.
    await w.getComponent(HelpTip).get('button').trigger('click')
    const group = [...document.body.querySelectorAll('bdi[dir="ltr"]')].find((b) => b.textContent === 'MSISDN + IMSI + IMEI')
    expect(group?.classList.contains('whitespace-nowrap')).toBe(true)
  })

  it('exports a template under its English name, whatever the page calls it, and a dashboard under its own', async () => {
    i18n.global.locale.value = 'fa'
    const template = (await page('/dashboards/templates/device-population')).findComponent(ExportDialog)
    expect(template.props('name')).toBe(i18n.global.t('dashboard.templates.devicePopulation.name'))
    expect(template.props('storedName')).toBe('Device population')
    const own = (await page('/dashboards/7')).findComponent(ExportDialog)
    expect([own.props('name'), own.props('storedName')]).toEqual(['Operations', 'Operations'])
  })

  it('says it again in the other language when the language changes, without being opened again', async () => {
    const w = await page('/dashboards/7')
    const edit = button(w, 'Edit')
    i18n.global.locale.value = 'fa'
    await nextTick()
    expect(edit.text()).toBe(i18n.global.t('actions.edit'))
    expect(english(said())).toEqual([])
    i18n.global.locale.value = 'en'
    await nextTick()
    expect(edit.text()).toBe('Edit')
  })
})

// ---------------------------------------------------------------------------------------------- around the page

describe('the lens bar and the switcher, in Persian', () => {
  const lenses: Array<[string, object, object]> = [
    ['nothing set', {}, {}],
    ['every filter, from the address', { countBy: 'subscribers', includeUnknownDevice: true, range: 'last30', vendor: 'Samsung', deviceType: 'Smartphone', operatingSystem: 'Android', tac: '35290611' }, {}],
    ['what the dashboard sets', { countBy: 'handsets', range: 'last90', vendor: 'Apple' }, { countBy: 'handsets', range: 'last90', vendor: 'Apple' }],
    ['dates of its own', { range: '2026-10-01..2026-10-31' }, {}],
  ]
  for (const [name, view, defaults] of lenses) inPersian(`the lens bar: ${name}`, () => put(ViewBar, { widgets: definition.widgets, view, defaults }))
  for (const t of TEMPLATES) {
    inPersian(`the lens bar over the ${t.key} cards`, () => put(ViewBar, { widgets: t.definition.widgets, view: { vendor: 'Samsung', range: 'last30' }, defaults: {} }))
  }

  const switcher = { list: list(), others: null, currentId: 7, currentTemplate: null, label: 'Operations', canManage: true }
  async function opened(props: Record<string, unknown>, query = '') {
    const w = await put(DashboardSwitcher, props)
    await w.find('button').trigger('click')
    await settle()
    if (query) {
      await w.find('input').setValue(query)
      await settle()
    }
    return w
  }
  inPersian('the switcher, open', () => opened(switcher))
  inPersian('the switcher, finding nothing', () => opened(switcher, 'zzzz'))
  inPersian("the switcher, with everybody else's", () =>
    opened({ ...switcher, others: [summary(20, 'Finance', { owner: { id: 5, displayName: 'Ana Ruiz' }, access: { ...access, level: 'manager' } })] }),
  )
  inPersian('the switcher, on a template, its list still coming', () =>
    opened({ ...switcher, list: undefined, currentId: null, currentTemplate: 'device-population', label: 'Operations', canManage: false }),
  )
  inPersian('the switcher, with nothing of their own', () => opened({ ...switcher, list: list({ mine: [], sharedWithMe: [] }), canManage: false }))

  it('finds a template by its Persian name, and by its English one', async () => {
    i18n.global.locale.value = 'fa'
    const persian = i18n.global.t('dashboard.templates.securityRisk.name')
    for (const query of [persian, 'Security']) {
      const w = await opened(switcher, query)
      expect(w.text()).toContain(persian)
      w.unmount()
    }
  })
})

// ---------------------------------------------------------------------------------------------- dialogs

describe('the dialogs, in Persian', () => {
  const name = {
    title: 'x',
    initialName: 'Operations',
    initialDescription: 'What the night shift watches',
    submitLabel: 'x',
    busy: false,
    error: null,
    maxName: 120,
    maxDescription: 1000,
    withDescription: true,
  }
  const titled = () => ({ ...name, title: i18n.global.t('dashboard.naming.rename'), submitLabel: i18n.global.t('actions.rename') })
  const errors: Array<[string, unknown]> = [
    ['a sentence of the server', new ApiError(500, { title: 'Internal Server Error', detail: 'The disk is full.' }, null)],
    ['a bare status', new ApiError(502, null, null)],
    ['a dashboard that is gone', new ApiError(404, { title: 'Not Found' }, null)],
    ['somebody saved first', new ApiError(409, { title: 'Conflict', currentRevision: 4, updatedAt: '2026-11-30T09:15:00Z', updatedBy: 'Sam Rivers' } as never, null)],
    ['no network', new Error('Failed to fetch')],
    ['something unknown', { odd: true }],
  ]
  inPersian('naming', () => dialog(NameDialog, titled()))
  for (const [label, error] of errors) inPersian(`naming, refused: ${label}`, () => dialog(NameDialog, { ...titled(), error }))
  inPersian('naming, too long and emptied', async () => {
    const w = await dialog(NameDialog, titled())
    await w.find('textarea').setValue('y'.repeat(1010))
    await w.find('input').setValue('   ')
    await settle()
  })

  for (const shared of [false, true]) inPersian(`deleting, shared ${shared}`, () => dialog(DeleteDialog, { name: 'Operations', shared, busy: false, error: null }))
  inPersian('deleting, refused', () => dialog(DeleteDialog, { name: 'Operations', shared: false, busy: false, error: new ApiError(500, { title: 'Internal Server Error' }, null) }))

  inPersian('confirming, with the usual way out', () =>
    dialog(ConfirmDialog, { title: i18n.global.t('dashboard.discard.title'), message: i18n.global.t('dashboard.discard.message'), confirmLabel: i18n.global.t('dashboard.discard.confirm'), danger: true }),
  )

  for (const updatedBy of ['Sam Rivers', null]) {
    for (const updatedAt of ['2026-11-30T09:15:00Z', null]) {
      for (const canCopy of [true, false]) {
        inPersian(`saved first by ${updatedBy ?? 'nobody named'}, ${updatedAt ? 'at a time' : 'at no time'}, ${canCopy ? 'a copy offered' : 'no copy'}`, () =>
          dialog(ConflictDialog, { updatedBy, updatedAt, canCopy }),
        )
      }
    }
  }

  inPersian('settings', () => dialog(DashboardSettingsDialog, { description: '', refreshMinutes: 0, defaults: {}, current: {} }))
  inPersian('settings, its view not what is on screen', () =>
    dialog(DashboardSettingsDialog, {
      description: 'What the night shift watches',
      refreshMinutes: 15,
      defaults: { countBy: 'subscribers', range: 'last30', includeUnknownDevice: true },
      current: { countBy: 'handsets', range: 'last90', vendor: 'Samsung', tac: '35290611' },
    }),
  )

  inPersian('a card that could not be drawn', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Broken = defineComponent({
      setup() {
        return () => {
          throw new Error('kaput')
        }
      },
    })
    await put(WidgetErrorBoundary, {}, { default: () => h(Broken) })
    expect(said()).toContain(i18n.global.t('dashboard.card.broken'))
  })
})

describe('sharing, in Persian', () => {
  const grants: DashboardGrants = {
    grants: [
      { id: 11, subjectType: 'role', subjectId: 3, subjectName: 'Analysts', subjectDetail: null, level: 'viewer', grantedAt: '2026-10-01T08:00:00Z', grantedBy: 'Me' },
      { id: 12, subjectType: 'user', subjectId: 4, subjectName: 'Ana Ruiz', subjectDetail: 'ana.ruiz', level: 'editor', grantedAt: '2026-10-02T08:00:00Z', grantedBy: null },
    ],
    maxGrants: 50,
  }
  const directory = { users: [{ type: 'user', id: 5, name: 'Sam Rivers', detail: 's.rivers' }], roles: [{ type: 'role', id: 6, name: 'Supervisors', detail: null }] }
  const serve = (g: DashboardGrants, d: object = directory) => answers((path) => (path.endsWith('/grants') ? g : path.includes('share-directory') ? d : []))

  inPersian('waiting for who has it', () => dialog(ShareDialog, { dashboard: detail() }))
  inPersian('shared with nobody', async () => {
    serve({ grants: [], maxGrants: 50 })
    await dialog(ShareDialog, { dashboard: detail() })
  })
  inPersian('shared with two, and looking for a third', async () => {
    serve(grants)
    const w = await dialog(ShareDialog, { dashboard: detail({ grantCount: 2 }) })
    await w.find('input').setValue('sa')
    await settle()
  })
  inPersian('looking for somebody who is not there', async () => {
    serve(grants, { users: [], roles: [] })
    const w = await dialog(ShareDialog, { dashboard: detail({ grantCount: 2 }) })
    await w.find('input').setValue('zzzz')
    await settle()
  })
  inPersian('shared with as many as it may be', async () => {
    serve({ ...grants, maxGrants: 2 })
    await dialog(ShareDialog, { dashboard: detail({ grantCount: 2 }) })
  })
  inPersian('refused', async () => {
    answers(() => new ApiError(500, { title: 'Internal Server Error' }, null))
    await dialog(ShareDialog, { dashboard: detail() })
  })

  it('keeps each name and username in its own direction', async () => {
    i18n.global.locale.value = 'fa'
    serve(grants)
    const w = await dialog(ShareDialog, { dashboard: detail({ grantCount: 2 }) })
    const isolated = isolatedNames()
    for (const name of ['Operations', 'Analysts', 'Ana Ruiz', 'ana.ruiz']) expect(isolated).toContain(name)
  })
})

// ---------------------------------------------------------------------------------------------- exports

/** Why a card is not in an export, as the API words it (DashboardWidgetDataLoader, DashboardExportService). */
const API_REASONS = {
  forbidden: 'Needs the risk.view permission, which you do not have.',
  notReady: 'Risk signals are not available.',
  error: 'The server could not prepare this widget.',
  noData: 'A lookup box: it has no data of its own.',
  interactive: 'Runs only on request, through its own audited endpoint: run it on the dashboard and export it from its own menu.',
} as const

function snapshotOf(def: DashboardDefinition, lens: object = { countBy: 'subscribers', range: 'last30', vendor: 'Samsung' }): DashboardSnapshot {
  const statuses = ['forbidden', 'notReady', 'error', 'noData', 'interactive'] as const
  return {
    dashboardId: 7,
    name: 'Operations',
    preparedAt: '2026-12-01T10:00:00Z',
    lens,
    widgets: def.widgets.map((w, i) => ({
      id: w.id,
      type: w.type,
      status: statuses[i % statuses.length]!,
      // Each status with the API's own sentence the first time round, and with none the second.
      reason: Math.floor(i / statuses.length) % 2 ? null : API_REASONS[statuses[i % statuses.length]!],
      data: null,
      asOf: i % 3 ? '2026-11-30' : null,
      notes: i % 3 ? ['Changes, not people: a number that changed twice is counted twice.', 'Values under 7 are not stored.'] : [],
      effective: { countBy: 'subscribers', range: 'last30' },
    })),
  }
}

describe('exports, in Persian', () => {
  const props = { widgetIds: null, dashboardId: 7, name: 'Operations', storedName: 'Operations', definition, lens: { vendor: 'Samsung' } }
  const prepare = async (w: VueWrapper) => {
    await w.findAll('button').at(-1)!.trigger('click')
    await settle()
  }
  for (const kind of ['png', 'print', 'csv'] as const) {
    inPersian(`${kind}: choosing`, () => dialog(ExportDialog, { ...props, kind }))
    inPersian(`${kind}: being prepared`, async () => prepare(await dialog(ExportDialog, { ...props, kind })))
    inPersian(`${kind}: prepared, nothing ready`, async () => {
      vi.spyOn(api, 'post').mockResolvedValue(snapshotOf(definition) as never)
      await prepare(await dialog(ExportDialog, { ...props, kind }))
    })
    inPersian(`${kind}: refused`, async () => {
      const refusal = new ApiError(500, { title: 'Internal Server Error', detail: 'Too many widgets.' }, null)
      vi.spyOn(api, 'post').mockRejectedValue(refusal)
      vi.spyOn(api, 'download').mockRejectedValue(refusal)
      await prepare(await dialog(ExportDialog, { ...props, kind }))
    })
  }

  it('tells the server the name the dashboard is stored under, and names the file by it, whatever the page calls it', async () => {
    i18n.global.locale.value = 'fa'
    const named = { ...props, dashboardId: null, name: i18n.global.t('dashboard.templates.devicePopulation.name'), storedName: 'Device population' }
    const post = vi.spyOn(api, 'post').mockResolvedValue(snapshotOf(definition) as never)
    const png = await dialog(ExportDialog, { ...named, kind: 'png' })
    await prepare(png)
    expect(post).toHaveBeenCalledWith('/api/v1/dashboards/export/snapshot', expect.objectContaining({ name: 'Device population' }), expect.anything())
    png.unmount()

    const files: string[] = []
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} }))
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      files.push(this.download)
    })
    const download = vi.spyOn(api, 'download').mockResolvedValue({ blob: new Blob(['x']), filename: null, included: 6, requested: 6 } as never)
    await prepare(await dialog(ExportDialog, { ...named, kind: 'csv' }))
    expect(download).toHaveBeenCalledWith('/api/v1/dashboards/export/csv', expect.objectContaining({ name: 'Device population' }), expect.anything())
    expect(files).toEqual(['device-population.zip'])
  })

  const report = { name: 'Operations', snapshot: snapshotOf(definition), definition, urlLens: { vendor: 'Samsung' }, widgetIds: definition.widgets.map((w) => w.id), showUnavailable: true }
  inPersian('the report', () => put(ReportView, report))
  inPersian('the report, page 2 of 3, for print', () => put(ReportView, { ...report, page: { index: 1, count: 3 }, variant: 'print' }))
  inPersian('the report of a dashboard that sets nothing', () =>
    put(ReportView, { ...report, definition: { ...definition, defaults: {} }, snapshot: snapshotOf(definition, {}), urlLens: {} }),
  )

  it("writes a card's day in both calendars and its cautions in Persian", async () => {
    i18n.global.locale.value = 'fa'
    const w = await put(ReportView, report)
    const line = w.findAll('.report-card header p').find((p) => p.find('time').exists())!
    expect(line.text().replace(/[\u200f\u2068\u2069]/g, '').replace(/\s+/g, ' ')).toBe(
      'مربوط به ۹ آذر ۱۴۰۵ (2026-11-30). ' +
        'شمار تعویض‌هاست، نه افراد: شماره‌ای که دو بار گوشی عوض کرده باشد دو بار شمرده می‌شود. مقدارهای کمتر از ۷ ذخیره نمی‌شوند.',
    )
    // The day, its Gregorian one and each caution keep an order of their own.
    expect(line.get('time').attributes('dir')).toBe('auto')
    expect(line.findAll('bdi')).toHaveLength(3)
  })

  // The API words a card that runs on request, and one with no data of its own, the same every time: the page names
  // those by their status. Which permission is missing only the API can say, and the page says it after it.
  const forbidden = { en: API_REASONS.forbidden, fa: 'به مجوز risk.view نیاز دارد که شما ندارید.' }
  it.each(['fa', 'en'] as const)('names a card left out by its status where the API always words it alike (%s)', async (locale) => {
    i18n.global.locale.value = locale
    vi.spyOn(api, 'post').mockResolvedValue(snapshotOf(definition) as never)
    const chosen = await dialog(ExportDialog, { ...props, kind: 'png' })
    await prepare(chosen)
    let text = said()
    expect(text).toContain(i18n.global.t('dashboard.exporting.reasons.interactive'))
    expect(text).toContain(i18n.global.t('dashboard.exporting.reasons.noData'))
    expect(text).toContain(forbidden[locale])
    expect(text).not.toContain(API_REASONS.interactive)
    expect(text).not.toContain(API_REASONS.noData)
    chosen.unmount()

    await put(ReportView, report)
    text = said()
    expect(text).toContain(i18n.global.t('dashboard.report.status.interactive'))
    expect(text).toContain(i18n.global.t('dashboard.report.status.noData'))
    expect(text).toContain(forbidden[locale])
    expect(text).not.toContain(API_REASONS.interactive)
    expect(text).not.toContain(API_REASONS.noData)
  })
})

// ---------------------------------------------------------------------------------------------- a card's frame

describe("a card's frame, in Persian", () => {
  // Every widget's body stubbed by its component's name: the frame is what is read here.
  const bodies = Object.fromEntries(allWidgets().map((w) => [(w.component as { __name?: string }).__name!, true]))
  async function host(instance: WidgetInstance, more: Record<string, unknown> = {}) {
    const w = mount(WidgetHost, {
      props: { widget: instance, defaults: {}, urlLens: {}, mode: 'view', ...more },
      attachTo: document.body,
      global: { plugins: [[VueQueryPlugin, { queryClient: client() }]], stubs: bodies },
    })
    await settle()
    return w
  }

  inPersian('with a view of its own', () => host(widget('device.top', { overrides: { countBy: 'handsets', range: 'last90' } }), { defaults: { countBy: 'subscribers' }, urlLens: { vendor: 'Samsung' } }))
  inPersian("under filters its source cannot take", () => host(widget('ops.freshness'), { urlLens: { vendor: 'Samsung', range: 'last30' } }))
  inPersian('under a range its rules do not take', () => host(widget('risk.overview'), { urlLens: { range: 'last30', vendor: 'Samsung' } }))
  inPersian('counting the population of today under a range', () => host(widget('device.distribution'), { urlLens: { range: 'last30' } }))
  inPersian('blocked by a permission', async () => {
    denied.add('risk.view')
    await host(widget('risk.overview'))
  })
  inPersian('blocked, being edited', async () => {
    denied.add('risk.view')
    await host(widget('risk.overview'), { mode: 'edit' })
  })
  inPersian('blocked by a choice it was given', async () => {
    denied.add('lookup.imsi')
    await host(widget('risk.list', { config: { ...defaultConfig('risk.list'), rule: 'HighDeviceCount30' } }))
  })
  inPersian('of a type this version does not know', () => host(widget('traffic.volume'), { mode: 'edit' }))
  inPersian('saved by a newer version', () => host(widget('metric.kpi', { configVersion: 99 })))

  it("names its menu's every item in Persian, viewed and edited", async () => {
    i18n.global.locale.value = 'fa'
    for (const more of [{}, { mode: 'edit', canMoveUp: true, canMoveDown: true, wide: true }]) {
      const w = await host(widget('device.top', { title: 'My vendors' }), more)
      const words = menus(w)
      expect(words).toContain('My vendors')
      expect(english(words)).toEqual([])
      w.unmount()
    }
  })
})

// ---------------------------------------------------------------------------------------------- adding a card

describe('adding and configuring a card, in Persian', () => {
  const props = { widget: null, defaults: {}, urlLens: {}, widgetCount: 3, maxWidgets: 24 }
  const t = (key: string, values: Record<string, unknown> = {}) => i18n.global.t(key, values)

  it('finds a widget by its Persian name, by its group, and by English', async () => {
    i18n.global.locale.value = 'fa'
    const persian = t('dashboard.types.device.top.name')
    for (const query of [persian, t('dashboard.groups.devices'), 'vendors']) {
      const w = await dialog(AddWidgetDialog, props)
      await w.find('input').setValue(query)
      await settle()
      const names = w.findAll('ul[aria-label] button .font-medium').map((n) => n.text())
      expect(names, query).toContain(query === 'vendors' ? t('dashboard.titles.topVendors') : persian)
      w.unmount()
    }
  })

  it("finds a widget by a word of its description, in either language", async () => {
    i18n.global.locale.value = 'fa'
    // "Modems" is only in the Device types preset's description, not in any name or group.
    const shown = t('dashboard.titles.deviceTypes')
    for (const query of ['مودم', 'modems']) {
      const w = await dialog(AddWidgetDialog, props)
      await w.find('input').setValue(query)
      await settle()
      expect(w.findAll('ul[aria-label] button .font-medium').map((n) => n.text()), query).toContain(shown)
      w.unmount()
    }
  })

  it('says it found nothing in Persian', async () => {
    i18n.global.locale.value = 'fa'
    const w = await dialog(AddWidgetDialog, props)
    await w.find('input').setValue('zzzz')
    await settle()
    expect(english(said()).filter((word) => word !== 'zzzz')).toEqual([])
  })

  it("names the parts of the form in Persian, and the widget's own settings", async () => {
    i18n.global.locale.value = 'fa'
    const w = await put(ConfigForm, {
      definition: getWidget('device.top')!,
      config: defaultConfig('device.top'),
      title: '',
      subtitle: '',
      overrides: { countBy: 'handsets' },
      dashboardView: { countBy: 'subscribers', vendor: 'Samsung' },
      errors: [],
      instance: widget('device.top'),
    })
    const text = said(w.element)
    for (const key of ['dashboard.form.title', 'dashboard.form.subtitle', 'dashboard.form.view']) expect(text).toContain(t(key))
    for (const key of ['dashboard.widget.labels.rankBy', 'dashboard.widget.options.vendor', 'dashboard.widget.help.recommendedForModels8']) {
      expect(text).toContain(t(key))
    }
    expect(english(text)).toEqual([])
  })

  it('describes every widget and preset in the catalogue in Persian', async () => {
    i18n.global.locale.value = 'fa'
    const w = await dialog(AddWidgetDialog, props)
    const descriptions = w.findAll('ul[aria-label] button .line-clamp-2').map((d) => d.text())
    expect(descriptions.length).toBeGreaterThan(40)
    expect(english(descriptions.join(' '))).toEqual([])
  })

  // The Risk area's rule titles are its own words, and are translated with it (22-internationalization.md, Plan).
  const ruleTitles = (text: string) => Object.values(RULE_TITLES).reduce((left, title) => left.split(title).join(' '), text)

  for (const definition of allWidgets()) {
    // The Explorer question's form draws Explorer's own editor, which is translated with Explorer.
    if (definition.settings) continue
    it(`names every setting of ${definition.type} in Persian`, async () => {
      i18n.global.locale.value = 'fa'
      const w = await put(ConfigForm, {
        definition,
        config: defaultConfig(definition.type),
        title: '',
        subtitle: '',
        overrides: {},
        dashboardView: {},
        errors: [],
        instance: widget(definition.type),
      })
      expect(english(ruleTitles(said(w.element)))).toEqual([])
    })
  }

  for (const definition of allWidgets()) {
    it(`says in Persian what ${definition.type} counts, over which days, and what to bear in mind`, async () => {
      i18n.global.locale.value = 'fa'
      const w = await put(WidgetAbout, { definition, filters: '', needs: [], missing: [] })
      // The source is an address on the API, read as it is written.
      const source = w.find('dd.font-mono').text()
      expect(english(said(w.element).split(source).join(' '))).toEqual([])
      for (const id of definition.caveats) expect(said(w.element)).toContain(t(`dashboard.widget.caveats.${id}`).replace(/[\u2066-\u2069]/g, ''))
    })
  }

  it("offers a preset's title in Persian, and adds the card under its English one", async () => {
    i18n.global.locale.value = 'fa'
    const shown = t('dashboard.titles.topVendors')
    const w = await dialog(AddWidgetDialog, props)
    await w.find('input').setValue('vendors')
    await settle()
    await w.findAll('ul[aria-label] button').find((b) => b.find('.font-medium').text() === shown)!.trigger('dblclick')
    await settle()
    expect(w.findComponent(ConfigForm).props('title')).toBe(shown)
    await w.find('form').trigger('submit')
    await settle()
    expect(w.emitted('done')![0]![0]).toMatchObject({ title: 'Top vendors' })
  })

  it("shows a card's stored title in Persian and keeps it as stored, while a title typed is kept as typed", async () => {
    i18n.global.locale.value = 'fa'
    const w = await dialog(AddWidgetDialog, { ...props, widget: widget('device.top', { title: 'Top vendors' }) })
    expect(w.findComponent(ConfigForm).props('title')).toBe(t('dashboard.titles.topVendors'))
    // The preview draws the card that would be saved.
    expect(w.findComponent(getWidget('device.top')!.component).props('instance')).toMatchObject({ title: 'Top vendors' })
    await w.find('form').trigger('submit')
    await settle()
    expect(w.emitted('done')![0]![0]).toMatchObject({ title: 'Top vendors' })

    w.findComponent(ConfigForm).vm.$emit('update:title', 'My vendors')
    await settle()
    await w.find('form').trigger('submit')
    await settle()
    expect(w.emitted('done')![1]![0]).toMatchObject({ title: 'My vendors' })
  })
})

// ---------------------------------------------------------------------------------------------- the English that changed

describe('the English that changed on purpose', () => {
  it("names a card added without a title by its type's name in Undo, not by its code", async () => {
    const w = await editing(await page('/dashboards/7'))
    w.findComponent({ name: 'AddWidgetDialog' }).vm.$emit('done', { id: null, type: 'device.top', config: defaultConfig('device.top'), title: null, subtitle: null, overrides: {} })
    await settle()
    // R26: the change and the shortcut are the button's description, not a native title.
    expect(w.get('button[aria-label="Undo"]').attributes('aria-description')).toBe('Undo Add Top values (Ctrl+Z)')
  })

  it('says in its own words that somebody saved first, not in the server\'s', async () => {
    await dialog(NameDialog, {
      title: 'Rename dashboard',
      initialName: 'Operations',
      submitLabel: 'Rename',
      busy: false,
      error: new ApiError(409, { title: 'Conflict', currentRevision: 4 } as never, null),
    })
    expect(said()).toContain('Somebody changed this dashboard; reload it and try again.')
    expect(said()).not.toContain('Conflict')
  })

  it('writes a limit with its thousands separated', async () => {
    const w = await dialog(NameDialog, { title: 'Rename dashboard', initialName: 'Operations', submitLabel: 'Rename', busy: false, error: null, maxDescription: 1000, withDescription: true })
    await w.find('textarea').setValue('y'.repeat(1010))
    await settle()
    expect(said()).toContain('1,010 characters; at most 1,000.')
  })

  it('says unknown devices are hidden in a report of a dashboard that sets nothing, as the server counts them', async () => {
    await put(ReportView, {
      name: 'Operations',
      snapshot: snapshotOf(definition, {}),
      definition: { ...definition, defaults: {} },
      urlLens: {},
      widgetIds: definition.widgets.map((w) => w.id),
      showUnavailable: true,
    })
    expect(said()).toContain('Counted by bindings · unknown devices hidden · All available days')
  })
})
