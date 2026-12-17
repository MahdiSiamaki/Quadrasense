import { mount, flushPromises } from '@vue/test-utils'
import { h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it, vi } from 'vitest'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'

it('restores a page, rejects unknown values and leaves private searches and other pages alone', async () => {
  const role = ref(''), page = ref(1), search = ref(''), enabled = ref(false)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:page', component: {} }] })
  await router.push('/list?role=first&page=3&active=true&search=private')
  const view = mount({
    setup() {
      useFilterAddress({ role: param(role, ['first', 'second']), active: param(enabled) }, { page, privateFilters: [search] })
      return () => h('div')
    },
  }, { global: { plugins: [router] } })
  await flushPromises()
  expect([role.value, enabled.value, page.value]).toEqual(['first', true, 3])
  expect(router.currentRoute.value.query).toEqual({ role: 'first', active: 'true', page: '3' })
  search.value = 'secret'
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ role: 'first', active: 'true' })
  role.value = 'second'
  page.value = 4
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({ role: 'second', active: 'true', page: '4' })
  await router.push('/list?role=unknown&active=x&page=3x')
  await flushPromises()
  expect(router.currentRoute.value.query).toEqual({})
  await router.push('/other?name=detail')
  role.value = 'first'
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/other?name=detail')
  view.unmount()
})

it('only submits the last text after 300 ms and holds exact lookups for explicit submission', async () => {
  vi.useFakeTimers()
  try {
    const term = ref(''), exact = ref('')
    const first = useFilterText(term), second = useFilterText(exact, true)
    first.draft.value = 'one'
    second.draft.value = 'exact'
    await vi.advanceTimersByTimeAsync(200)
    first.draft.value = 'two'
    await vi.advanceTimersByTimeAsync(299)
    expect(term.value).toBe('')
    await vi.advanceTimersByTimeAsync(1)
    expect(term.value).toBe('two')
    expect(exact.value).toBe('')
    second.apply()
    expect(exact.value).toBe('exact')
  } finally { vi.useRealTimers() }
})
