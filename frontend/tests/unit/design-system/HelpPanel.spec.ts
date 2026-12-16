import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { expect, it } from 'vitest'
import HelpPanel from '@/design-system/HelpPanel.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import { closeArticle } from '@/features/help/articles'
import { setLanguage } from '@/i18n'
import en from '@/features/help/articles/en.json'
import fa from '@/features/help/articles/fa.json'

it('opens the same bilingual article beside the page and restores focus', async () => {
  const tip = mount(HelpTip, { attachTo: document.body, props: { article: 'logs', label: 'Time', text: 'Duration' } })
  const panel = mount(HelpPanel, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })
  try {
    await tip.get('button').trigger('click')
    await flushPromises()
    document.querySelector<HTMLButtonElement>('[role=dialog] button')!.click()
    await flushPromises()
    expect(document.activeElement).toBe(panel.get('aside').element)
    expect(panel.text()).toContain(en.logs.parts.limits)
    expect(panel.getComponent(RouterLinkStub).props('to')).toBe('/help/logs')
    setLanguage('fa')
    await flushPromises()
    expect(panel.text()).toContain(fa.logs.parts.use)
    await panel.get('aside').trigger('keydown', { key: 'Escape' })
    expect(panel.find('aside').exists()).toBe(false)
    expect(document.activeElement).toBe(tip.get('button').element)
  } finally {
    closeArticle()
    tip.unmount()
    panel.unmount()
    setLanguage('en')
  }
})

it('has matching topics and sections in each language and no misplaced Latin separators', () => {
  expect(Object.keys(en)).toEqual(Object.keys(fa))
  for (const id of Object.keys(en) as Array<keyof typeof en>) {
    expect(Object.keys(en[id].parts)).toEqual(Object.keys(fa[id].parts))
    for (const text of [fa[id].title, fa[id].short, ...Object.values(fa[id].parts)]) {
      expect(text).not.toMatch(/^[a-zA-Z]|[a-zA-Z][a-zA-Z0-9]*[،؛:]/)
    }
  }
})
