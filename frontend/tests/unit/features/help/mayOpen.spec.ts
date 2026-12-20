import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

/*
  An article names a page as a link only for a person who may open it, as the router's guard decides: every route on the
  way to it lets them in. Anyone else reads the name (W10, item 8).
*/
const granted = new Set<string>()
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ can: (permission: string) => granted.has(permission) }) }))

const { useMayOpen } = await import('@/features/help/articles/mayOpen')
const { default: ArticleBlocks } = await import('@/features/help/articles/ArticleBlocks.vue')

const page = { render: () => null }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: page },
    { path: '/lookup', component: page, meta: { permission: 'lookup.subscriber' } },
    {
      path: '/settings',
      component: page,
      meta: { anyPermission: ['users.view', 'roles.view'] },
      children: [{ path: 'users', component: page, meta: { permission: 'users.view' } }, { path: 'roles', component: page }],
    },
    { path: '/:pathMatch(.*)*', component: page },
  ],
})

function rule() {
  let may: ((to: string) => boolean) | undefined
  mount(defineComponent({ setup: () => { may = useMayOpen(); return () => h('i') } }), { global: { plugins: [router] } })
  return may!
}

describe('which pages an article may lead to', () => {
  it('lets in only where every route on the way does', () => {
    granted.clear()
    const may = rule()
    expect(may('/')).toBe(true)
    expect(may('/lookup')).toBe(false)
    expect(may('/settings/roles')).toBe(false)

    granted.add('lookup.subscriber').add('roles.view')
    expect(may('/lookup')).toBe(true)
    expect(may('/settings/roles')).toBe(true)
    // The section opens for roles, and its users page asks for a permission of its own.
    expect(may('/settings/users')).toBe(false)
  })

  it('never leads to a page that does not exist', () => {
    granted.clear()
    expect(rule()('/no-such-page')).toBe(false)
  })

  it('shows a link to those who may, and the name to anyone else', () => {
    granted.clear()
    const blocks = 'Open [the lookup](/lookup) or [the start](/).'
    const read = () => mount(ArticleBlocks, { props: { blocks }, global: { plugins: [router], stubs: { RouterLink: RouterLinkStub } } })

    let view = read()
    expect(view.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toEqual(['/'])
    expect(view.text()).toBe('Open the lookup or the start.')

    granted.add('lookup.subscriber')
    view = read()
    expect(view.findAllComponents(RouterLinkStub).map((l) => l.props('to'))).toEqual(['/lookup', '/'])
  })
})
