import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { CURRENT_USER_KEY, type CurrentUser } from '@/api/auth'
import { i18n } from '@/i18n'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'
import { queryClient } from '@/lib/queryClient'
import { router } from '@/router'

/*
  A page's name in its browser tab, in the page's language. The breadcrumbs take it from the same place
  (`src/router/pageTitle.ts`; `shell.spec.ts`).
*/

const person = (more: Partial<CurrentUser> = {}) =>
  ({ id: 1, username: 'a.person', permissions: [], roles: [], mustChangePassword: false, mustSetUpTwoStep: false, ...more }) as unknown as CurrentUser

beforeEach(() => {
  // Nothing here is about what a page loads.
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })))
})

afterEach(() => {
  i18n.global.locale.value = 'en'
  queryClient.clear()
  vi.unstubAllGlobals()
})

/** The words at a path of the messages, or nothing. */
const words = (messages: object, path: string) =>
  path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], messages)

describe('the name of a page', () => {
  it('is in the messages, in both languages, for every address that shows one', () => {
    const named = router.getRoutes().filter((r) => !r.redirect && r.path !== '/settings' && r.path !== '/help')
    expect(named.length).toBeGreaterThan(30)

    const missing = named.filter((r) => {
      const key = r.meta['titleKey'] as string | undefined
      return !key || typeof words(en, key) !== 'string' || typeof words(fa, key) !== 'string'
    })
    expect(missing.map((r) => r.path)).toEqual([])
  })

  it('is not written in English beside the address', () => {
    expect(router.getRoutes().filter((r) => 'title' in r.meta).map((r) => r.path)).toEqual([])
  })

  const PAGES: Array<[path: string, who: CurrentUser | null, english: string, persian: string]> = [
    ['/login', null, 'Sign in', 'ورود'],
    ['/recover', null, 'Forgot password', 'فراموشی رمز عبور'],
    ['/change-password', person({ mustChangePassword: true }), 'Change password', 'تغییر رمز عبور'],
    ['/set-up-two-step', person({ mustSetUpTwoStep: true }), 'Set up two-step sign-in', 'راه‌اندازی ورود دومرحله‌ای'],
    ['/no-access', person(), 'No access', 'بدون دسترسی'],
  ]

  async function open(path: string, who: CurrentUser | null) {
    if (who) queryClient.setQueryData(CURRENT_USER_KEY, who)
    await router.push(path)
    expect(router.currentRoute.value.path).toBe(path)
  }

  for (const [path, who, english, persian] of PAGES) {
    it(`is on the tab of ${path}, in either language`, async () => {
      await open(path, who)
      expect(document.title).toBe(`${english} · Quadrasense`)

      // The language changes and the page does not.
      i18n.global.locale.value = 'fa'
      await nextTick()
      expect(document.title).toBe(`${persian} · Quadrasense`)
    })
  }

  it('stays that of the page in front when a move to another is stopped', async () => {
    await open('/login', null)
    const stop = router.beforeEach((to) => to.path !== '/recover')
    await router.push('/recover')
    stop()
    expect(document.title).toBe('Sign in · Quadrasense')
  })
})

const componentSources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

it('reserves the page heading for PageHeader, authentication and the exported report', () => {
  const headings = Object.entries(componentSources)
    .filter(([file, source]) => !file.startsWith('/src/features/auth/') && /<h1\b/.test(source))
    .map(([file]) => file).sort()
  expect(headings).toEqual(['/src/design-system/PageHeader.vue', '/src/features/dashboard/components/ReportView.vue'])
})

it('uses Tabs for navigation and leaves SegmentedControl as a radio group', () => {
  expect(componentSources['/src/design-system/SegmentedControl.vue']).not.toMatch(/\btabs\s*\??:|role="tab(list)?"/)
  expect(Object.values(componentSources).filter(source => /<SegmentedControl\b[^>]*\s(?:v-bind:|:)?tabs\b/.test(source))).toEqual([])
})
