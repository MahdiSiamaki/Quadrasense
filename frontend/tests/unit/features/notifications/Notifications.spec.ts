import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { h } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import { NOTIFICATION_KINDS, type Notification, type NotificationKind, type NotificationList } from '@/api/notifications'
import { setLanguage } from '@/i18n'
import NotificationBell from '@/features/notifications/NotificationBell.vue'
import NotificationSettings from '@/features/notifications/NotificationSettings.vue'
import NotificationText from '@/features/notifications/NotificationText.vue'

/*
  The bell (NF-13). The server sends what happened and its figures; the sentence is the page's, in the reader's
  language. Opening the panel marks nothing as read: a press on a line does, and "Mark all" does.
*/
const item = (id: number, kind: NotificationKind, facts: Notification['facts'] = {}, read = false): Notification =>
  ({ id, kind, facts, read, raisedAt: '2026-12-20T06:00:00Z', to: `/page-of/${kind}` })

const close: (() => void)[] = []
afterEach(() => {
  close.splice(0).forEach((f) => f())
  document.body.innerHTML = ''
  setLanguage('en')
})
function client() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  close.push(() => queryClient.clear())
  return [[VueQueryPlugin, { queryClient }]] as never
}

async function bell(answer: NotificationList | Error) {
  const get = vi.spyOn(api, 'get').mockImplementation(() => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(structuredClone(answer)) as never))
  const post = vi.spyOn(api, 'post').mockResolvedValue(undefined)
  const view = mount(NotificationBell, { attachTo: document.body, global: { plugins: client(), stubs: { RouterLink: RouterLinkStub } } })
  close.push(() => view.unmount())
  await flushPromises()
  const trigger = view.get('button')
  const panel = () => document.body.querySelector<HTMLElement>('[role=dialog]')
  return { view, get, post, trigger, panel, open: async () => { await trigger.trigger('click'); await flushPromises() } }
}

describe('the bell', () => {
  it('counts what is new, and opening it marks nothing as read', async () => {
    const { trigger, post, panel, open } = await bell({ items: [item(2, 'planningReady', { day: '2026-12-19' }), item(1, 'feedMissing', { day: '2026-12-18' }, true)], unread: 1 })
    expect(trigger.attributes('aria-label')).toBe('1 unread notification')
    expect(trigger.text()).toBe('1')
    await open()
    expect(panel()!.querySelectorAll('li')).toHaveLength(2)
    expect(panel()!.textContent).toContain('No file has arrived for')
    expect(post).not.toHaveBeenCalled()
    expect(trigger.text()).toBe('1')
  })

  it('writes 9+ for more than nine, in the reader\'s digits, and no figure for none', async () => {
    expect((await bell({ items: [], unread: 9 })).trigger.text()).toBe('9')
    expect((await bell({ items: [], unread: 10 })).trigger.text()).toBe('9+')
    const none = await bell({ items: [], unread: 0 })
    expect([none.trigger.text(), none.trigger.attributes('aria-label')]).toEqual(['', 'Notifications'])
    setLanguage('fa')
    expect((await bell({ items: [], unread: 10 })).trigger.text()).toBe('۹+')
  })

  it('marks the line that is pressed as read at once, and leads to its page', async () => {
    const { view, trigger, post, panel, open } = await bell({ items: [item(7, 'importHeld', { file: 'a.csv' }), item(6, 'importFailed', { file: 'b.csv' })], unread: 2 })
    await open()
    const links = view.findAllComponents(RouterLinkStub)
    expect(links.map((l) => l.props('to'))).toEqual(['/page-of/importHeld', '/page-of/importFailed', '/settings/notifications'])
    await links[0]!.trigger('click')
    await flushPromises()
    expect(post).toHaveBeenCalledExactlyOnceWith('/api/v1/notifications/read', { ids: [7] })
    expect(trigger.text()).toBe('1')
    expect(panel()).toBeNull()
  })

  it('marks every one with one press', async () => {
    const { trigger, post, panel, open } = await bell({ items: [item(7, 'riskReady', { day: '2026-12-19', n: 4 }), item(6, 'backupOverdue')], unread: 2 })
    await open()
    panel()!.querySelector<HTMLButtonElement>('header button')!.click()
    await flushPromises()
    expect(post).toHaveBeenCalledExactlyOnceWith('/api/v1/notifications/read', { ids: null })
    expect(trigger.text()).toBe('')
    expect(panel()!.querySelector('header button')).toBeNull()
  })

  it('says when there is nothing, and when it could not be read', async () => {
    const empty = await bell({ items: [], unread: 0 })
    await empty.open()
    expect(empty.panel()!.textContent).toContain('Nothing in the last 30 days.')
    close.pop()!()
    const failed = await bell(new Error('no'))
    await failed.open()
    expect(failed.panel()!.textContent).toContain('The notifications could not be loaded.')
  })
})

describe('what a notification says', () => {
  const say = (kind: NotificationKind, facts: Notification['facts']) => {
    // In a line of its own, as the bell draws it: the sentence is words and components side by side.
    const view = mount({ render: () => h('p', h(NotificationText, { item: item(1, kind, facts) })) })
    const text = view.text()
    view.unmount()
    return text
  }
  // As the server writes them: a fact a kind has not is null, never left out.
  const NONE = { day: null, n: null, file: null, person: null, checks: null, decision: null }

  it('is one sentence with its own figures, in the singular and the plural', () => {
    expect(say('feedLate', { ...NONE, day: '2026-10-31', n: 53 })).toMatch(/^The newest day in the data is .+, 53 days ago\.$/)
    expect(say('riskReady', { ...NONE, day: '2026-10-31', n: 1 })).toMatch(/with 1 new entry\.$/)
    expect(say('riskReady', { ...NONE, day: '2026-10-31', n: 0 })).toMatch(/with 0 new entries\.$/)
    expect(say('exportWaiting', { ...NONE, person: 'test.analyst', n: 12_400 })).toBe('test.analyst asks for a file of 12,400 rows and needs a second person.')
    expect(say('exportDecided', { ...NONE, person: 'test.reviewer', decision: 'approved' })).toBe('test.reviewer approved your request. The file is ready to download.')
    expect(say('exportDecided', { ...NONE, person: 'test.reviewer', decision: 'rejected' })).toBe('test.reviewer rejected your request for a file.')
    expect(say('dayFlagged', { ...NONE, day: '2026-10-31', checks: ['rows'] })).toMatch(/is flagged: .+\.$/)
  })

  it('never makes up a figure it was not given', () => {
    // No earlier run to compare with is not "0 new entries", and no backup at all has no day.
    expect(say('riskReady', { ...NONE, day: '2026-10-31' })).toBe('Risk signals are ready for Oct 31, 2026.')
    expect(say('backupOverdue', NONE)).toBe('No backup has succeeded yet.')
  })

  it('knows every kind the server tells, in its order', () => {
    const server = readFileSync('../backend/src/Sqm.Application/Notifications/Notifications.cs', 'utf8')
    const named = new Map([...server.matchAll(/const string (\w+) = "(\w+)";/g)].map((m) => [m[1], m[2]]))
    const told = [...server.slice(server.indexOf(' All { get; }')).matchAll(/^\s*\((\w+), \[/gm)].map((m) => named.get(m[1]))
    expect(told).toEqual([...NOTIFICATION_KINDS])
  })

  it.each(NOTIFICATION_KINDS)('is there in both languages for %s, with no name of a message left in it', (kind) => {
    const facts = { day: '2026-10-31', n: 3, file: 'a.csv', person: 'test.reviewer', checks: ['rows'], decision: 'approved' as const }
    const english = say(kind, facts)
    setLanguage('fa')
    const persian = say(kind, facts)
    for (const text of [english, persian]) expect(text).not.toMatch(/notifications\.|\{\w+\}/)
    expect(persian).toMatch(/[آ-ی]/)
    expect(persian).not.toBe(english)
  })
})

describe('choosing what to be told', () => {
  const render = async (kinds: { kind: NotificationKind; on: boolean }[], put = vi.fn().mockResolvedValue(undefined)) => {
    vi.spyOn(api, 'get').mockResolvedValue({ kinds })
    vi.spyOn(api, 'put').mockImplementation(put)
    const view = mount(NotificationSettings, { global: { plugins: client(), stubs: { PageHeader: true } } })
    close.push(() => view.unmount())
    await flushPromises()
    return { view, put, switches: () => view.findAll('[role=switch], input[type=checkbox]') }
  }

  it('offers only what this person may be told, and leaves out a group with nothing in it', async () => {
    const { view, switches } = await render([{ kind: 'riskReady', on: true }, { kind: 'exportDecided', on: false }])
    expect(switches()).toHaveLength(2)
    expect(view.text()).toContain('New results')
    expect(view.text()).toContain('Identifier exports')
    expect(view.text()).not.toContain('Daily files')
    expect(view.text()).not.toContain('System')
  })

  it('has a switch for every kind there is', async () => {
    const { switches } = await render(NOTIFICATION_KINDS.map((kind) => ({ kind, on: true })))
    expect(switches()).toHaveLength(NOTIFICATION_KINDS.length)
  })

  it('sends every kind that is off, not only the one just turned', async () => {
    const { put, switches } = await render([{ kind: 'riskReady', on: true }, { kind: 'planningReady', on: true }, { kind: 'exportDecided', on: false }])
    await switches()[0]!.trigger('click')
    await flushPromises()
    expect(put).toHaveBeenCalledExactlyOnceWith('/api/v1/notifications/choices', { off: ['riskReady', 'exportDecided'] })
  })

  it('goes back to what is saved when the server does not take it, and says so', async () => {
    const { view, switches } = await render([{ kind: 'riskReady', on: true }], vi.fn().mockRejectedValue(new Error('no')))
    expect(switches()[0]!.attributes('aria-checked')).toBe('true')
    await switches()[0]!.trigger('click')
    await flushPromises()
    expect(view.text()).toContain('Your choice was not saved. Try again.')
    expect(switches()[0]!.attributes('aria-checked')).toBe('true')
  })
})
