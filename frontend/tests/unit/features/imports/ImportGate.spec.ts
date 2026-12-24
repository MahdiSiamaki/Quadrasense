import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { ApiError } from '@/api/client'
import type { ImportHold } from '@/api/imports'
import { setLanguage } from '@/i18n'

/*
  A file the gate stopped (NF-20): what is unusual about it beside what is usual, and two answers that ask why. Who may
  repeat an import decides; everyone else sees the comparison and is told who does.
*/
const state = vi.hoisted(() => ({ may: true }))
const decide = { mutateAsync: vi.fn(), reset: vi.fn(), isPending: ref(false), error: ref<unknown>(null) }
vi.mock('@/features/auth/useAuth', async (original) => ({
  ...(await original<object>()), useAuth: () => ({ can: (code: string) => code === 'import.reprocess' && state.may }),
}))
vi.mock('@/features/imports/useImportQueries', () => ({ useImportActions: () => ({ decide }) }))

const { default: ImportHoldCard } = await import('@/features/imports/ImportHoldCard.vue')

const hold: ImportHold = {
  heldAt: '2026-10-28T06:00:00Z', files: 28, waitingBehind: 2, decision: null, decidedBy: null, decidedAt: null, reason: null,
  measures: [
    { measure: 'rows', value: 1_200_000, usual: 3_800_000, low: 1_900_000, high: null, out: true },
    { measure: 'addedShare', value: 0.51, usual: 0.523, low: 0.4, high: 0.65, out: false },
    { measure: 'noHandsetShare', value: 0.0021, usual: 0.0004, low: null, high: 0.01, out: false },
    { measure: 'malformedShare', value: 0.012, usual: 0.0123, low: null, high: null, out: false },
  ],
}
const card = (more: Partial<ImportHold> = {}) => mount(ImportHoldCard, { attachTo: document.body, props: { jobId: 512, hold: { ...hold, ...more } } })
/** The answers on the card itself: the dialog behind them has a button of the same words. */
const button = (view: ReturnType<typeof card>, words: string) => view.findAll('button[type=button]').find((b) => b.text() === words)

beforeEach(() => {
  state.may = true
  decide.mutateAsync.mockReset().mockResolvedValue(undefined)
  decide.error.value = null
  setLanguage('en')
})

describe('the import gate', () => {
  it('sets each measure beside the usual one and says which is out of line', () => {
    const view = card()
    expect(view.text()).toContain('Usual is the middle value of the 28 files before it.')
    expect(view.text()).toContain('Nothing of this file is in the data yet.')
    expect(view.text()).toContain('2 later days wait too, because days enter in order.')
    expect(view.findAll('tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))).toEqual([
      ['Rows', '1,200,000', '3,800,000', '1,900,000 or more', 'Out of line'],
      ['Additions, share of rows', '51.0%', '52.3%', '40.0% to 65.0%', 'As usual'],
      ['No handset, share of rows', '0.21%', '0.04%', '1.00% or less', 'As usual'],
      ['Malformed IMEI, share of rows', '1.20%', '1.23%', '—', 'As usual'],
    ])
    view.unmount()
  })

  it.each([['release', 'Import it anyway'], ['refuse', 'Refuse the file']] as const)('asks why before it can %s a file, and sends the reason', async (decision, words) => {
    const view = card()
    await button(view, words)!.trigger('click')
    const dialog = view.get('dialog')
    const send = dialog.get<HTMLButtonElement>('button[type=submit]')
    expect(send.text()).toBe(words)
    await dialog.get('textarea').setValue('too short')
    expect(send.element.disabled).toBe(true)
    await dialog.get('form').trigger('submit')
    expect(decide.mutateAsync).not.toHaveBeenCalled()
    await dialog.get('textarea').setValue('  The operator confirmed it  ')
    expect(send.element.disabled).toBe(false)
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(decide.mutateAsync).toHaveBeenCalledExactlyOnceWith({ jobId: 512, decision, reason: 'The operator confirmed it' })
    view.unmount()
  })

  it('keeps the reason and says what the server said when the answer is refused', async () => {
    const view = card()
    await button(view, 'Refuse the file')!.trigger('click')
    decide.mutateAsync.mockImplementation(async () => {
      decide.error.value = new ApiError(409, { title: 'Already decided', detail: 'Someone let this file in a moment ago.' }, null)
      throw decide.error.value
    })
    await view.get('dialog textarea').setValue('The file is half empty')
    await view.get('dialog form').trigger('submit')
    await flushPromises()
    expect(view.get<HTMLDialogElement>('dialog').element.open).toBe(true)
    expect(view.get('dialog').text()).toContain('Someone let this file in a moment ago.')
    expect(view.get<HTMLTextAreaElement>('dialog textarea').element.value).toBe('The file is half empty')
    view.unmount()
  })

  it('shows the comparison to everyone, and the answers only to who may give one', () => {
    state.may = false
    const view = card()
    expect(view.findAll('tbody tr')).toHaveLength(4)
    expect(button(view, 'Import it anyway')).toBeUndefined()
    expect(view.text()).toContain('Someone who may repeat an import decides.')
    view.unmount()
  })

  it.each([['released', 'let it in on'], ['refused', 'refused it on']] as const)('keeps who %s it, when and why, and asks no more', (decision, words) => {
    const view = card({ decision, decidedBy: 'test.reviewer', decidedAt: '2026-10-28T08:00:00Z', reason: 'The operator confirmed it' })
    expect(view.text()).toContain('test.reviewer ' + words)
    expect(view.text()).toContain('“The operator confirmed it”')
    expect(view.text()).not.toContain('Nothing of this file is in the data yet.')
    expect(button(view, 'Import it anyway')).toBeUndefined()
    view.unmount()
  })
})
