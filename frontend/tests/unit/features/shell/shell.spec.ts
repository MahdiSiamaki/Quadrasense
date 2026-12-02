import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { CURRENT_USER_KEY } from '@/api/auth'
import { i18n } from '@/i18n'
import AppSidebar from '@/features/shell/AppSidebar.vue'
import AppTopBar from '@/features/shell/AppTopBar.vue'
import { groupsFor, isCurrent } from '@/features/shell/navigation'

/*
  The sidebar and the slim bar above the page (ADR-034), mounted with a real router and query layer and only
  the network replaced: what a person can open, where they are, the rail, the drawer, and the breadcrumbs, in
  both languages.
*/

const EVERYTHING = [
  'dashboard.view', 'device.view', 'explorer.query', 'planning.view', 'risk.view', 'import.view',
]

function person(permissions: readonly string[]) {
  return {
    id: 1, username: 'a.person', displayName: 'A Person', permissions, roles: ['Analyst'],
    mustChangePassword: false, mustSetUpTwoStep: false, appearance: null,
  }
}

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  i18n.global.locale.value = 'en'
  vi.unstubAllGlobals()
})

async function mountShell(component: Component, at: string, permissions: readonly string[], props = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = new URL(url, 'http://test').pathname
    const body = path === '/api/v1/auth/me' ? person(permissions) : []
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(CURRENT_USER_KEY, person(permissions))

  const page = { template: '<p>page</p>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page, meta: { title: 'Dashboard' } },
      { path: '/dashboards/:id', component: page, meta: { titleKey: 'nav.dashboard', title: 'Dashboard' } },
      { path: '/devices', component: page, meta: { title: 'Devices' } },
      { path: '/devices/:tac', component: page, meta: { titleKey: 'pages.device', title: 'Device' } },
      { path: '/settings/users', component: page, meta: { title: 'Users' } },
      { path: '/:other(.*)', component: page },
    ],
  })
  await router.push(at)
  await router.isReady()

  wrapper = mount(component, { props, global: { plugins: [router, [VueQueryPlugin, { queryClient: client }]] } })
  await flushPromises()
  return wrapper
}

const linkTexts = (w: VueWrapper) => w.findAll('a').map((a) => a.text().trim()).filter(Boolean)

describe('the sidebar', () => {
  it('shows only what the person can open, in the groups that have something', async () => {
    const w = await mountShell(AppSidebar, '/', ['dashboard.view'], { mode: 'docked' })

    expect(linkTexts(w)).toEqual(expect.arrayContaining(['Dashboard', 'Help', 'Settings']))
    expect(linkTexts(w)).not.toContain('Devices')
    expect(linkTexts(w)).not.toContain('Imports')
    expect(w.findAll('[role="group"]').map((g) => g.text())).toHaveLength(1)
  })

  it('marks the page the person is on, by more than a colour', async () => {
    const w = await mountShell(AppSidebar, '/devices/35123456', EVERYTHING, { mode: 'docked' })

    const current = w.findAll('a[aria-current="page"]')
    expect(current.map((a) => a.text().trim())).toEqual(['Devices'])
    // The bar on the inline-start edge, the right edge in Persian.
    expect(current[0]!.find('span.-start-3').exists()).toBe(true)
  })

  it('collapses to the rail and back, keeping the names for screen readers and remembering the choice', async () => {
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    // The collapse control by its name: the account menu's trigger is a disclosure too.
    const toggle = () => w.find('button[aria-label="Collapse the sidebar"], button[aria-label="Expand the sidebar"]')

    const wasRail = toggle().attributes('aria-expanded') === 'false'
    await toggle().trigger('click')
    expect(toggle().attributes('aria-expanded')).toBe(wasRail ? 'true' : 'false')
    expect(localStorage.getItem('sqm.sidebar')).toBe(wasRail ? 'expanded' : 'rail')

    // Back to where it was, and on the rail the names stay readable.
    await toggle().trigger('click')
    if (!wasRail) await toggle().trigger('click')
    const onRail = toggle().attributes('aria-expanded') === 'false'
    if (onRail) {
      // In its group: on the rail the brand link goes to / and has a title too.
      const dashboard = w.find('[role="group"] a[href="/"]')
      expect(dashboard.attributes('title')).toBe('Dashboard')
      expect(dashboard.find('span.sr-only').text()).toBe('Dashboard')
    }
  })

  it('in the drawer can be closed, not collapsed', async () => {
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'drawer' })

    expect(w.find('button[aria-label="Collapse the sidebar"], button[aria-label="Expand the sidebar"]').exists()).toBe(false)
    await w.find('button[aria-label="Close navigation"]').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('speaks Persian', async () => {
    i18n.global.locale.value = 'fa'
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })

    expect(linkTexts(w)).toEqual(expect.arrayContaining(['داشبورد', 'دستگاه‌ها', 'ورود داده', 'راهنما', 'تنظیمات']))
  })
})

describe('the breadcrumbs', () => {
  const crumbs = (w: VueWrapper) => w.findAll('nav[aria-label] li').map((li) => li.text().trim())

  it('name the section alone when the person is at its start', async () => {
    expect(crumbs(await mountShell(AppTopBar, '/', EVERYTHING))).toEqual(['Dashboard'])
  })

  it('name the section and the page when the page is deeper', async () => {
    const w = await mountShell(AppTopBar, '/devices/35123456', EVERYTHING)
    expect(crumbs(w)).toEqual(['Devices', 'Device'])
    expect(w.find('nav[aria-label] a').attributes('href')).toBe('/devices')
  })

  it('do not repeat a saved dashboard, which is still the Dashboard', async () => {
    i18n.global.locale.value = 'fa'
    expect(crumbs(await mountShell(AppTopBar, '/dashboards/12', EVERYTHING))).toEqual(['داشبورد'])
  })

  it('take a settings section\'s own name, and speak Persian', async () => {
    expect(crumbs(await mountShell(AppTopBar, '/settings/users', EVERYTHING))).toEqual(['Settings', 'Users'])
    wrapper?.unmount()
    i18n.global.locale.value = 'fa'
    expect(crumbs(await mountShell(AppTopBar, '/devices/35123456', EVERYTHING))).toEqual(['دستگاه‌ها', 'دستگاه'])
  })
})

describe('where a person is', () => {
  it('keeps a saved dashboard in the Dashboard, and a section to its own paths', () => {
    expect(isCurrent({ to: '/', also: ['/dashboards'] }, '/dashboards/5')).toBe(true)
    expect(isCurrent({ to: '/', also: ['/dashboards'] }, '/devices')).toBe(false)
    expect(isCurrent({ to: '/devices' }, '/devices/35123456')).toBe(true)
    expect(isCurrent({ to: '/devices' }, '/devicesx')).toBe(false)
  })

  it('leaves out a group with nothing the person can open', () => {
    expect(groupsFor([])).toEqual([])
    expect(groupsFor(['import.view']).map((g) => g.key)).toEqual(['data'])
  })
})
