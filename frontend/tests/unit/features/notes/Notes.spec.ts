import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api, ApiError } from '@/api/client'
import type { ChartNote } from '@/api/notes'
import { setLanguage } from '@/i18n'
import { noteMarks, notesAt, notesByDay, noteTooltip, setChartNotes } from '@/lib/chart-notes'

/*
  Notes on the days of the charts (NF-17): one list for everybody, read by every chart from one place. A person's note
  is their own words - drawn as text, never as markup - and only they may take it away.
*/
const state = vi.hoisted(() => ({ may: true }))
vi.mock('@/features/auth/useAuth', async (original) => ({
  ...(await original<object>()), useAuth: () => ({ can: (code: string) => code === 'note.write' && state.may }),
}))
const { default: NotesDialog } = await import('@/features/notes/NotesDialog.vue')

const note = (id: number, day: string, more: Partial<ChartNote> = {}): ChartNote =>
  ({ id, day, kind: 'person', text: `Note ${id}`, facts: {}, author: 'test.analyst', mine: false, ...more })

const close: (() => void)[] = []
afterEach(() => {
  close.splice(0).forEach((f) => f())
  state.may = true
  setChartNotes([])
  setLanguage('en')
})

describe('notes on a chart', () => {
  it('gathers a day\'s notes, and gives a chart only those of its own places', () => {
    setChartNotes([note(1, '2026-10-05'), note(2, '2026-10-05'), note(3, '2026-11-02')])
    expect(notesByDay.value.get('2026-10-05')).toEqual(['Note 1', 'Note 2'])
    // By week, two days share a place; a day outside the chart has none.
    expect([...notesAt((day) => (day < '2026-11' ? 'week 41' : null))]).toEqual([['week 41', ['Note 1', 'Note 2']]])
    expect([...notesAt((day) => ({ '2026-10-05': 0 })[day])]).toEqual([[0, ['Note 1', 'Note 2']]])
  })

  it('writes the product\'s own notes in the reader\'s language', () => {
    setChartNotes([note(1, '2026-09-14', { kind: 'gsmaVersion', text: null, facts: { version: 'v2026.09.01' }, author: null }),
      note(2, '2026-11-06', { kind: 'countingMethod', text: null, author: null })])
    expect(notesByDay.value.get('2026-09-14')).toEqual(['GSMA catalogue v2026.09.01 came into use'])
    setLanguage('fa')
    expect(notesByDay.value.get('2026-09-14')![0]).toMatch(/[آ-ی].*v2026\.09\.01|v2026\.09\.01.*[آ-ی]/)
    expect(notesByDay.value.get('2026-11-06')![0]).toMatch(/[آ-ی]/)
  })

  it('draws a mark for each place in a series of its own, and none where nothing is noted', () => {
    expect(noteMarks([])).toEqual([])
    const [marks] = noteMarks(['2026-10-05', '2026-10-07']) as [{ id: string; data: unknown[]; silent: boolean; markLine: { data: unknown[]; animation: boolean } }]
    expect([marks.id, marks.data, marks.silent, marks.markLine.animation]).toEqual(['notes', [], true, false])
    expect(marks.markLine.data).toEqual([{ xAxis: '2026-10-05' }, { xAxis: '2026-10-07' }])
  })

  it('shows what a person wrote as text, never as markup', () => {
    expect(noteTooltip(undefined)).toBe('')
    const html = noteTooltip(['<img src=x onerror=alert(1)> & more'])
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; more')
  })
})

describe('the list of notes', () => {
  async function render(list: ChartNote[]) {
    vi.spyOn(api, 'get').mockResolvedValue(list)
    const post = vi.spyOn(api, 'post').mockResolvedValue({ id: 9 })
    const remove = vi.spyOn(api, 'delete').mockResolvedValue(undefined)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    const view = mount(NotesDialog, { attachTo: document.body, props: { open: true }, global: { plugins: [[VueQueryPlugin, { queryClient }]] } })
    close.push(() => { view.unmount(); queryClient.clear() })
    await flushPromises()
    return { view, post, remove, buttons: () => view.findAll('button').map((b) => b.text()) }
  }

  it('is newest first, signed, with a way to remove only one\'s own', async () => {
    const { view } = await render([note(1, '2026-10-05', { mine: true }), note(2, '2026-11-02'), note(3, '2026-09-14', { kind: 'gsmaVersion', facts: { version: 'v2026.09.01' }, author: null, text: null })])
    const rows = view.findAll('li')
    expect(rows.map((r) => r.get('bdi').text())).toEqual(['Note 2', 'Note 1', 'GSMA catalogue v2026.09.01 came into use'])
    expect(rows[2]!.text()).toContain('Added by the system')
    expect(rows.map((r) => r.find('button').exists())).toEqual([false, true, false])
  })

  it('asks once more before a note is removed', async () => {
    const { view, remove } = await render([note(4, '2026-10-05', { mine: true })])
    const button = view.get('li button')
    await button.trigger('click')
    expect(remove).not.toHaveBeenCalled()
    expect(button.text()).toBe('Yes, remove it')
    await button.trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledExactlyOnceWith('/api/v1/notes/4')
  })

  it('sends a day and its words, and keeps both when the server refuses them', async () => {
    const { view, post } = await render([])
    expect(view.text()).toContain('No notes yet.')
    const [day, words] = view.findAll('input')
    const add = view.get<HTMLButtonElement>('button[type=submit]')
    expect(add.element.disabled).toBe(true)
    await day!.setValue('2026-10-05')
    await day!.trigger('change')
    await words!.setValue('  The Nowruz campaign began ')
    expect(add.element.disabled).toBe(false)
    post.mockRejectedValueOnce(new ApiError(400, { title: 'Not saved', detail: 'A note never names a subscriber.' }, null))
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(view.text()).toContain('A note never names a subscriber.')
    expect((words!.element as HTMLInputElement).value).toBe('  The Nowruz campaign began ')
    await view.get('form').trigger('submit')
    await flushPromises()
    expect(post).toHaveBeenLastCalledWith('/api/v1/notes', { day: '2026-10-05', text: 'The Nowruz campaign began' })
    expect((words!.element as HTMLInputElement).value).toBe('')
  })

  it('is only read by who may not write', async () => {
    state.may = false
    const { view, buttons } = await render([note(5, '2026-10-05', { mine: true })])
    expect(view.find('input').exists()).toBe(false)
    expect(view.find('li button').exists()).toBe(false)
    expect(buttons()).not.toContain('Add note')
  })
})
