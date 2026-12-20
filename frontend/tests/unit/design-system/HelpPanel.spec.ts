import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import HelpPanel from '@/design-system/HelpPanel.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import { closeArticle } from '@/features/help/articles'
import { setLanguage } from '@/i18n'
import { plain } from '@/features/help/articles/search'
import en from '@/features/help/articles/en.json'
import fa from '@/features/help/articles/fa.json'

// Which pages this person may open is the router's and the account's to say (mayOpen.spec.ts); the panel is tested here.
vi.mock('@/features/help/articles/mayOpen', () => ({ useMayOpen: () => () => true }))

/** An article part's first words, as the page shows them. */
const first = (part: string | readonly unknown[]) => plain(typeof part === 'string' ? part : (part[0] as string)).slice(0, 60)

it('opens the same bilingual article beside the page and restores focus', async () => {
  const tip = mount(HelpTip, { attachTo: document.body, props: { article: 'logs', part: 'limits', label: 'Time', text: 'Duration' } })
  const panel = mount(HelpPanel, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })
  try {
    await tip.get('button').trigger('click')
    await flushPromises()
    document.querySelector<HTMLButtonElement>('[role=dialog] button')!.click()
    await flushPromises()
    expect(document.activeElement).toBe(panel.get('aside').element)
    expect(panel.text()).toContain(first(en.logs.parts.limits))
    expect(panel.getComponent(RouterLinkStub).props('to')).toBe('/help/logs#limits')
    setLanguage('fa')
    await flushPromises()
    expect(panel.text()).toContain(first(fa.logs.parts.use))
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
