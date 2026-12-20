import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import { CURRENT_USER_KEY } from '@/api/auth'
import { i18n } from '@/i18n'
import { useAppearance } from '@/lib/appearance'
import AppSidebar from '@/features/shell/AppSidebar.vue'
import AppTopBar from '@/features/shell/AppTopBar.vue'
import { groupsFor, isCurrent } from '@/features/shell/navigation'

/*
  The sidebar and the slim bar above the page (ADR-034), mounted with a real router and query layer and only
  the network replaced: what a person can open, where they are, the rail, the drawer, and which pages name a parent, in
  both languages.
*/

const EVERYTHING = [
  'dashboard.view', 'device.view', 'explorer.query', 'planning.view', 'risk.view', 'import.view',
]

function person(permissions: readonly string[], roles: readonly string[] = ['Analyst']) {
  return {
    id: 1, username: 'a.person', displayName: 'A Person', permissions, roles,
    mustChangePassword: false, mustSetUpTwoStep: false, appearance: null,
  }
}

let wrapper: VueWrapper | undefined

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  useAppearance().reset()
  i18n.global.locale.value = 'en'
  vi.unstubAllGlobals()
})

async function mountShell(
  component: Component, at: string, permissions: readonly string[], props = {}, roles?: readonly string[],
) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const path = new URL(url, 'http://test').pathname
    const body = path === '/api/v1/auth/me' ? person(permissions, roles) : []
    return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(CURRENT_USER_KEY, person(permissions, roles))

  const page = { template: '<p>page</p>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page, meta: { titleKey: 'nav.dashboard' } },
      { path: '/dashboards/:id', component: page, meta: { titleKey: 'nav.dashboard' } },
      { path: '/devices', component: page, meta: { titleKey: 'nav.devices' } },
      { path: '/devices/:tac', component: page, meta: { titleKey: 'pages.device' } },
      { path: '/settings/users', component: page, meta: { titleKey: 'settings.sections.users' } },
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

describe('the account menu', () => {
  // The account button is the foot's one disclosure that names a panel.
  const account = (w: VueWrapper) => w.find('button[aria-controls]')
  const panel = (w: VueWrapper) => w.find(`[id="${account(w).attributes('aria-controls')}"]`)

  it('leaves the sidebar\'s foot to rows of one kind: no theme button, no language pill', async () => {
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })

    expect(w.findAll('[role="radiogroup"]')).toHaveLength(0)
    expect(w.text()).not.toContain('English')
  })

  it('holds the theme and the language, as the Appearance page offers them', async () => {
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    await account(w).trigger('click')

    const groups = panel(w).findAll('[role="radiogroup"]')
    expect(groups.map((g) => g.attributes('aria-label'))).toEqual(['Theme', 'Language'])
    expect(groups[0]!.findAll('[role="radio"]').map((b) => b.text())).toEqual(['System', 'Light', 'Dark'])

    await groups[0]!.findAll('[role="radio"]')[2]!.trigger('click')
    expect(useAppearance().appearance.theme).toBe('dark')

    // Each language by its own name, marked as that language for a screen reader.
    const persian = groups[1]!.find('[role="radio"][lang="fa"]')
    expect(persian.text()).toBe('فارسی')
    await persian.trigger('click')
    await flushPromises()
    expect(useAppearance().appearance.language).toBe('fa')
    expect(i18n.global.locale.value).toBe('fa')
    expect(panel(w).findAll('[role="radiogroup"]').map((g) => g.attributes('aria-label'))).toEqual(['پوسته', 'زبان'])
  })

  it('shows the theme in force beside its label: with System chosen, what the system gives', async () => {
    // happy-dom answers prefers-color-scheme from its device settings, read each time it is asked.
    const device = (window as unknown as { happyDOM: { settings: { device: { prefersColorScheme: string } } } })
      .happyDOM.settings.device
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    await account(w).trigger('click')
    const moon = () => panel(w).find('.theme-icon').classes().includes('is-dark')

    expect(moon()).toBe(false)
    device.prefersColorScheme = 'dark'
    try {
      useAppearance().set('theme', 'light')
      await flushPromises()
      expect(moon()).toBe(false)

      useAppearance().set('theme', 'system')
      await flushPromises()
      expect(moon()).toBe(true)
    } finally {
      device.prefersColorScheme = 'light'
    }
  })

  it('opens beside the docked sidebar, and upward inside the drawer', async () => {
    const docked = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    await account(docked).trigger('click')
    expect(panel(docked).classes()).toEqual(expect.arrayContaining(['start-full', 'bottom-0']))
    docked.unmount()

    const drawer = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'drawer' })
    await account(drawer).trigger('click')
    expect(panel(drawer).classes()).toEqual(expect.arrayContaining(['bottom-full', 'inset-x-0']))
  })

  it('scrolls in a window too short for it, rather than losing its top', async () => {
    for (const mode of ['docked', 'drawer']) {
      const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode })
      await account(w).trigger('click')
      expect(panel(w).classes()).toContain('overflow-y-auto')
      expect(panel(w).classes().some((c) => c.startsWith('max-h-'))).toBe(true)
      w.unmount()
    }
  })

  /*
    As the proposal's phone frame draws them: 44 px rows and buttons, 52 for the account, 36 px choices. Classes,
    because happy-dom lays nothing out; the sizes themselves were measured in a browser (ADR-034).
  */
  it('is sized for a finger in the drawer, as everything there is, and for a pointer when docked', async () => {
    const FINGER = ['h-11', 'h-13', 'size-11']
    // Every control but the brand, which is a way home and not a row, and the choices, which are checked apart.
    const controls = (w: VueWrapper) =>
      w.findAll('a, button').filter((c) => c.attributes('role') !== 'radio' && c.attributes('aria-label') !== 'Quadrasense home')
    const small = (w: VueWrapper) => controls(w).filter((c) => !FINGER.some((size) => c.classes().includes(size)))
    const choices = (w: VueWrapper) => w.findAll('[role="radio"]')

    const drawer = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'drawer' })
    await account(drawer).trigger('click')
    // Seven pages, Help, Settings, the account and its menu's two rows, and the button that closes the drawer.
    expect(controls(drawer)).toHaveLength(13)
    expect(small(drawer).map((c) => c.text() || c.attributes('aria-label'))).toEqual([])
    expect(choices(drawer).map((c) => c.classes().includes('h-9'))).toEqual([true, true, true, true, true])
    drawer.unmount()

    const docked = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    await account(docked).trigger('click')
    expect(small(docked)).toHaveLength(13)
    expect(choices(docked).some((c) => c.classes().includes('h-9'))).toBe(false)
    docked.unmount()

    const bar = await mountShell(AppTopBar, '/', EVERYTHING)
    expect(bar.find('button[aria-label="Open navigation"]').classes()).toContain('size-11')
  })

  it('counts the permissions in Persian digits, a quantity', async () => {
    i18n.global.locale.value = 'fa'
    const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' })
    await account(w).trigger('click')

    expect(panel(w).text()).toContain('Analyst · ۶ مجوز')
    // The name, the username and the role names isolated, so none takes those digits into its own direction.
    expect(panel(w).findAll('bdi').map((b) => b.text())).toEqual(['A Person', 'a.person', 'Analyst'])
  })

  it('lists several roles in the order and with the comma of the page, each name apart', async () => {
    const roles = async () => {
      const w = await mountShell(AppSidebar, '/', EVERYTHING, { mode: 'docked' }, ['Administrator', 'Analyst'])
      await account(w).trigger('click')
      // After the person's name and username, the roles.
      return { line: panel(w).text(), names: panel(w).findAll('bdi').map((b) => b.text()).slice(2) }
    }

    expect((await roles()).line).toContain('Administrator, Analyst · 6 permissions')
    wrapper?.unmount()

    i18n.global.locale.value = 'fa'
    const persian = await roles()
    expect(persian.line).toContain('Administrator، Analyst · ۶ مجوز')
    expect(persian.names).toEqual(['Administrator', 'Analyst'])
  })

  it('says when there is none', async () => {
    const w = await mountShell(AppSidebar, '/', [], { mode: 'docked' }, [])
    await account(w).trigger('click')
    expect(panel(w).text()).toContain('no role assigned · no permissions')
  })
})

describe('the parent link', () => {
  /*
    W5 took the breadcrumbs out of the bar: a page names its parent in its own header (R2-R4), and PageHeader.spec.ts
    draws that link in both languages and leads it back to the list. Here, which pages name one and in which words: the
    thing a list leads to names that list, and a section's own pages - the Dashboard, a saved dashboard, a settings
    section - name no parent above themselves.
  */
  const headers = Object.fromEntries(
    Object.entries(import.meta.glob('/src/features/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
      .filter(([, source]) => source.includes('<PageHeader'))
      .map(([file, source]) => [
        file.slice('/src/features/'.length),
        /:parent="\{ label: t\('([\w.]+)'\), to: '([^']+)' \}"/.exec(source)?.slice(1) ?? null,
      ]),
  )

  it('name the section alone when the person is at its start, and on a saved dashboard, which is still the Dashboard', () => {
    expect(Object.keys(headers).length).toBeGreaterThan(20)
    expect(headers['dashboard/DashboardPage.vue']).toBeNull()
    expect(headers['devices/DevicesHeader.vue']).toBeNull()
    expect(headers['imports/ImportCenterPage.vue']).toBeNull()
  })

  it('name the section and lead back to it when the page is deeper, and nowhere else', () => {
    expect(Object.fromEntries(Object.entries(headers).filter(([, parent]) => parent))).toEqual({
      'admin/roles/PermissionMatrixPage.vue': ['settings.sections.roles', '/settings/roles'],
      'admin/roles/RoleDetailPage.vue': ['settings.sections.roles', '/settings/roles'],
      'admin/users/UserDetailPage.vue': ['settings.sections.users', '/settings/users'],
      'devices/DeviceDetailPage.vue': ['nav.devices', '/devices'],
      'help/HelpArticlePage.vue': ['pages.helpCenter', '/help'],
      'imports/ImportDetailPage.vue': ['pages.importCenter', '/imports'],
    })
  })

  it("take a settings section's own name, and speak Persian", () => {
    expect(headers['admin/users/UsersPage.vue']).toBeNull()
    const named = (key: string, language: 'en' | 'fa') => {
      i18n.global.locale.value = language
      return i18n.global.t(key)
    }
    expect(named('settings.sections.users', 'en')).toBe('Users')
    expect(named('settings.sections.users', 'fa')).toBe('کاربران')
    expect(named('nav.devices', 'en')).toBe('Devices')
    expect(named('nav.devices', 'fa')).toBe('دستگاه‌ها')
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
