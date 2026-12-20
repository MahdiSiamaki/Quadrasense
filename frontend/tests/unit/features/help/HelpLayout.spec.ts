import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import HelpLayout from '@/features/help/HelpLayout.vue'
import { articlesOf } from '@/features/help/articles'
import { scrollBehavior } from '@/router/scroll'

/*
  The frame around Help's pages (W10). A new page opens at its top: the list of a topic's articles stays beside a long
  article, so one is often chosen from the end of another, and the router keeps the scroll position. Since W5 the
  application's router opens every new page at its top (`router/scroll.ts`), so the frame is mounted with it. Above the
  page, on a narrow window, the list wraps rather than scrolls, so the article being read is never past an edge. The
  Help Center's start has no list: it takes the whole width.
*/
const Page = defineComponent({ render: () => h('p', 'a page') })

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    scrollBehavior,
    routes: [
      {
        path: '/help',
        component: HelpLayout,
        children: [
          { path: '', component: Page },
          { path: 'api-reference', component: Page },
          { path: ':id', component: Page },
        ],
      },
    ],
  })
  await router.push(path)
  await router.isReady()
  wrapper = mount(defineComponent({ render: () => h(RouterView) }), { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return router
}

describe('the Help frame', () => {
  it('opens a new page at its top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const router = await mountAt('/help/api-reference')
    scrollTo.mockClear() // the first page opened at its top too; what is checked is the move

    await router.push('/help/importing-files')
    await flushPromises()

    expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it('leaves an anchor on the same page to the browser', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const router = await mountAt('/help/api-reference')
    scrollTo.mockClear() // the first page opened at its top too; what is checked is the move

    await router.push('/help/api-reference#IntegrationHistory')
    await flushPromises()

    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('wraps the topic\'s articles above the page on a narrow window, every one in sight, rather than scrolling them', async () => {
    // Settings' longer list scrolls in one row. Help's did, and hid the API reference past the
    // row's edge at 375 px: measured in the browser, which lays out what this DOM cannot.
    await mountAt('/help/api-reference')
    const row = wrapper!.get('nav[aria-label="Articles of this topic"] > ul')

    expect(row.classes()).toContain('flex-wrap')
    expect(row.classes()).not.toContain('overflow-x-auto')
    expect(row.findAll('a').map((a) => a.attributes('href')))
      .toEqual(['/help/api', ...articlesOf('api').map((id) => '/help/' + id), '/help/api-reference'])
    expect(row.get('a[aria-current="page"]').text()).toBe('API reference')
  })

  it('lists an article\'s topic beside it, and nothing beside the Help Center\'s start', async () => {
    const router = await mountAt('/help/threshold')
    const links = wrapper!.findAll('nav[aria-label="Articles of this topic"] a').map((a) => a.attributes('href'))
    expect(links[0]).toBe('/help/risk')
    expect(links).toContain('/help/threshold')
    expect(wrapper!.get('a[aria-current="page"]').attributes('href')).toBe('/help/threshold')

    await router.push('/help')
    await flushPromises()
    expect(wrapper!.find('nav[aria-label="Articles of this topic"]').exists()).toBe(false)
  })
})
