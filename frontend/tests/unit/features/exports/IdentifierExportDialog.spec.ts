import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { IdentifierExport, IdentifierExportRequest, ExportSubject } from '@/api/identifierExports'
import { setLanguage } from '@/i18n'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'

/*
  One dialog asks for every file that names somebody (NF-24): the reason, what is left of the day, and what happens
  next are on it before the button is pressed. The server counts and decides again.
*/
const saved = vi.hoisted(() => vi.fn())
vi.mock('@/api/client', async (original) => ({ ...(await original<object>()), saveFile: saved }))

const RISK = {
  request: { source: 'risk', list: { rule: 'HighDeviceCount30' } } as unknown as IdentifierExportRequest,
  subject: { source: 'risk', rule: 'HighDeviceCount30', view: 'risk', asOf: '2026-10-31' } as ExportSubject,
}
const CAMPAIGN = {
  request: { source: 'campaign', view: 'esim', class: 'capable', runId: 7 } as IdentifierExportRequest,
  subject: {
    source: 'campaign', view: 'esim', class: 'capable', reason: null, filter: { vendor: null, model: null, deviceType: null }, asOfSequence: 7, asOfDate: '2026-10-31',
  } as ExportSubject,
}
const REASON = 'The security office asked for it'

const close: (() => void)[] = []
afterEach(() => {
  close.splice(0).forEach((f) => f())
  saved.mockReset()
  setLanguage('en')
})

async function render(what: typeof RISK, rows: number | null, more: { taken?: number; threshold?: number; list?: Error; made?: Partial<IdentifierExport> } = {}) {
  const get = vi.spyOn(api, 'get').mockImplementation(() => more.list
    ? Promise.reject(more.list)
    : Promise.resolve({ requests: [], allowance: { rows: 10_000, taken: more.taken ?? 0 }, campaignThreshold: more.threshold ?? 0, validHours: 72 }))
  const post = vi.spyOn(api, 'post').mockResolvedValue({
    id: 31, status: 'approved', canDownload: true, rowCount: rows, expiresAt: '2026-12-04T08:00:00Z', ...more.made,
  })
  const file = { blob: new Blob(['x']) }
  const download = vi.spyOn(api, 'download').mockResolvedValue(file as never)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const view = mount(IdentifierExportDialog, {
    attachTo: document.body, props: { open: true, ...what, identifiers: ['imsi'], rows, fileName: 'list.csv' },
    global: { plugins: [[VueQueryPlugin, { queryClient }]], stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })
  close.push(() => { view.unmount(); queryClient.clear() })
  await flushPromises()
  const send = view.get<HTMLButtonElement>('button[type=submit]')
  return { view, get, post, download, file, send, submit: async () => { await view.get('form').trigger('submit'); await flushPromises() } }
}

describe('asking for a file that names somebody', () => {
  it('needs a reason of ten characters before it can be sent', async () => {
    const { view, send } = await render(RISK, 379)
    expect(view.text()).toContain('The file names SIMs. Your reason is kept in the audit log')
    expect(send.element.disabled).toBe(true)
    await view.get('textarea').setValue('  too short   ')
    expect(send.element.disabled).toBe(true)
    await view.get('textarea').setValue('long enough')
    expect(send.element.disabled).toBe(false)
  })

  it('saves the file at once within the allowance, and says what is left first', async () => {
    const { view, post, download, file, send, submit } = await render(RISK, 379, { taken: 402 })
    expect(view.text()).toContain('402 of 10,000 rows used')
    expect(view.text()).toContain('It downloads at once and leaves 9,219 rows for today.')
    expect(send.text()).toBe('Export CSV')
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(post).toHaveBeenCalledExactlyOnceWith('/api/v1/identifier-exports', { ...RISK.request, purpose: REASON })
    expect(download).toHaveBeenCalledExactlyOnceWith('/api/v1/identifier-exports/31/download', {})
    expect(saved).toHaveBeenCalledExactlyOnceWith(file, 'list.csv')
    expect(view.emitted('close')).toHaveLength(1)
  })

  it('over what is left it says that a second person decides, sends it, and saves nothing', async () => {
    const { view, download, send, submit } = await render(RISK, 501, { taken: 9_500, made: { status: 'pending', canDownload: false } })
    expect(view.text()).toContain('This is more than the 500 rows left for today, so a second person approves it first.')
    expect(send.text()).toBe('Send for approval')
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(download).not.toHaveBeenCalled()
    expect(view.text()).toContain('The bell tells you when it is decided.')
    expect(view.emitted('close')).toBeUndefined()
    // The rows left are the limit, not one below it.
    expect((await render(RISK, 500, { taken: 9_500 })).send.text()).toBe('Export CSV')
  })

  it('follows the server when it finds more than the page expected', async () => {
    const { view, download, submit } = await render(RISK, 100, { made: { status: 'pending', canDownload: false, rowCount: 10_400 } })
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(download).not.toHaveBeenCalled()
    expect(view.text()).toContain('10,400')
    expect(saved).not.toHaveBeenCalled()
  })

  it('sends every campaign list to a second person, whatever its size', async () => {
    const { view, send, submit } = await render(CAMPAIGN as unknown as typeof RISK, 3, { made: { status: 'pending', canDownload: false } })
    expect(view.text()).toContain('Every campaign list is approved by a second person before it can be downloaded.')
    expect(view.text()).not.toContain('Your allowance today')
    expect(send.text()).toBe('Send for approval')
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(saved).not.toHaveBeenCalled()
  })

  it('says why the server refused, and keeps the reason that was written', async () => {
    const { view, post, submit } = await render(RISK, 379)
    post.mockRejectedValue(new Error('The list needs both permissions.'))
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(view.text()).toContain('The list needs both permissions.')
    expect(view.get<HTMLTextAreaElement>('textarea').element.value).toBe(REASON)
    expect(view.emitted('close')).toBeUndefined()
  })

  it('takes the rows once: a download that failed is tried again without a second request', async () => {
    const { view, get, post, download, file, send, submit } = await render(RISK, 6_000)
    download.mockRejectedValueOnce(new Error('The connection was lost.'))
    // Once granted, the server counts the rows as taken: 4,000 are left, fewer than the file holds.
    get.mockResolvedValue({ requests: [], allowance: { rows: 10_000, taken: 6_000 }, campaignThreshold: 0, validHours: 72 })
    await view.get('textarea').setValue(REASON)
    await submit()
    expect(view.text()).toContain('The connection was lost.')
    expect(view.text()).toContain('It downloads at once and leaves 4,000 rows for today.')
    expect(send.text()).toBe('Export CSV')
    await submit()
    expect(post).toHaveBeenCalledTimes(1)
    expect(download).toHaveBeenCalledTimes(2)
    expect(saved).toHaveBeenCalledExactlyOnceWith(file, 'list.csv')
  })

  it('still asks when the allowance cannot be read, and says so', async () => {
    const { view, send } = await render(RISK, 379, { list: new Error('no') })
    expect(view.text()).toContain('Your allowance could not be read. It is checked when you export.')
    expect(send.text()).toBe('Export CSV')
  })
})
