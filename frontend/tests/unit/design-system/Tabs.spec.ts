import { expect, it } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import Tabs from '@/design-system/Tabs.vue'

const tabs = [
  { id: 'one', label: 'First', to: '/' },
  { id: 'two', label: 'Next', to: '/?tab=two', quiet: true },
]

it('gives a quiet tab a usable address and marks only the current link', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] })
  await router.push('/')
  const view = mount(Tabs, { global: { plugins: [router] }, props: { tabs, label: 'Sample', modelValue: 'one' } })
  expect(view.get('[aria-current=page]').text()).toBe('First')
  const link = view.findAll('a')[1]!
  expect(link.attributes('href')).toBe('/?tab=two')
  expect(link.text()).toContain('no data yet')
  expect(link.attributes('aria-disabled')).toBeUndefined()
  await link.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.tab).toBe('two')
  router.back()
  await flushPromises()
  expect(router.currentRoute.value.fullPath).toBe('/')
})

it.each(['ltr', 'rtl'])('keeps a local result out of the address and follows %s keys', async dir => {
  const host = document.createElement('div')
  host.dir = dir
  document.body.append(host)
  const view = mount(Tabs, { attachTo: host, props: { label: 'Result', tabs, local: true, modelValue: 'one', panelId: 'result' } })
  try {
    expect(view.find('a').exists()).toBe(false)
    expect(view.get('[aria-selected=true]').attributes('aria-controls')).toBe('result')
    const buttons = view.findAll('button')
    await buttons[0]!.trigger('keydown', { key: dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[1]!.element)
    await buttons[1]!.trigger('keydown', { key: 'Home' })
    expect(view.emitted('update:modelValue')).toEqual([['two'], ['one']])
  } finally { view.unmount(); host.remove() }
})
