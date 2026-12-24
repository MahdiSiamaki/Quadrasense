import { afterEach, expect, it, vi } from 'vitest'
import { h, provide, ref } from 'vue'
import { headerSource, useHeaderSource } from '@/features/shell/headerSource'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PageHeader from '@/design-system/PageHeader.vue'
import { i18n } from '@/i18n'

const state = vi.hoisted(() => ({ allowed: true, days: 48, missing: 2 }))
vi.mock('@/features/auth/useAuth', () => ({
  Permission: { ImportView: 'import.view' }, useAuth: () => ({ can: () => state.allowed }),
}))
vi.mock('@/features/imports/useImportQueries', () => ({
  useFreshness: () => ({ data: { value: [{
    sourceCode: 'SQM', latestBusinessDate: '2026-12-12', daysBehind: state.days,
    missingBusinessDates: Array.from({ length: state.missing }, () => '2026-12-10'),
  }] } }),
}))
vi.mock('@/api/notifications', () => ({
  useNotifications: () => ({ data: { value: { items: [], unread: 3 } }, isPending: { value: false }, isError: { value: false } }),
  useMarkRead: () => ({ mutate: () => {} }),
}))
vi.mock('@/features/imports/uploadQueue', () => ({
  useUploadQueue: () => ({ totals: { __v_isRef: true, value: { files: 2, percent: 43, msLeft: null } } }),
}))

afterEach(() => {
  i18n.global.locale.value = 'en'
  Object.assign(state, { allowed: true, days: 48, missing: 2 })
})

async function render(heading: string, parent?: { label: string; to: string }) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:page(.*)', component: {} }],
  })
  await router.push('/devices/sample')
  const view = mount({
    setup() {
      provide(headerSource, useHeaderSource(ref(false)))
      return () => h(PageHeader, { title: heading, parent, fresh: true }, { actions: () => h('button', 'Test') })
    },
  }, { global: { plugins: [router] } })
  await flushPromises()
  return view
}

it.each(['en', 'fa'] as const)('shows the name once, an upload and missing days in %s', async lang => {
  i18n.global.locale.value = lang
  const view = await render('Sample', { label: 'Catalogue', to: '/devices' })
  try {
    expect(view.findAll('h1')).toHaveLength(1)
    expect(view.text().split('Sample')).toHaveLength(2)
    expect(view.get('nav a').attributes('href')).toBe('/devices')
    expect(view.text()).toContain(lang === 'en' ? '2 days missing' : '۲ روز کم است')
    expect(view.text()).toContain(lang === 'en' ? 'Uploading 2 files' : 'بارگذاری ۲ فایل')
    expect(view.get('[data-header-actions]').text()).toContain('Test')
    // The bell is on every page, with what is new on it (NF-13).
    expect(view.get('button[aria-haspopup=dialog][aria-label]').attributes('aria-label')).toBe(lang === 'en' ? '3 unread notifications' : '۳ اعلان خوانده‌نشده')
  } finally { view.unmount() }
})

it('has no spare parent and reports the age only past 45 days, with permission', async () => {
  state.missing = 0
  for (const [allowed, days, age] of [[true, 45, false], [true, 46, true], [false, 46, false]] as const) {
    Object.assign(state, { allowed, days })
    const view = await render('Sample')
    expect(view.find('nav').exists()).toBe(false)
    expect(view.text().includes('days ago')).toBe(age)
    expect(view.text().includes('Data through')).toBe(allowed)
    view.unmount()
  }
})
