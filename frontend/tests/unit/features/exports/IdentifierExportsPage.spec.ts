import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { ExportSubject, IdentifierExport } from '@/api/identifierExports'
import { setLanguage } from '@/i18n'
import IdentifierExportsPage from '@/features/exports/IdentifierExportsPage.vue'

/*
  Every file that names somebody, on one page (NF-24). A campaign list keeps the codes of the class and reason it was
  cut from; the page names each in the words Planning used when it was requested, in either language - never the code
  itself, which once read "2G/3G sunset: exposed" and, on a Persian page, ran back to front.
*/
const campaign = (view: 'sunset' | 'esim' | 'slots', cls: string, reason: string | null = null, vendor: string | null = null): ExportSubject => ({
  source: 'campaign', view, class: cls, reason, filter: { vendor, model: null, deviceType: null }, asOfSequence: 236, asOfDate: '2026-10-31',
})
const file = (id: number, subject: ExportSubject, more: Partial<IdentifierExport> = {}): IdentifierExport => ({
  id, subject, identifiers: ['msisdn'], rowCount: 1200, purpose: 'A test of the page', requestedBy: 'test.reviewer', requestedAt: '2026-12-01T08:00:00Z',
  needsApproval: true, status: 'approved', decidedBy: null, decidedAt: null, decisionNote: null, expiresAt: null, downloads: 0,
  canDownload: false, canDecide: false, ...more,
})

const close: (() => void)[] = []
afterEach(() => {
  close.splice(0).forEach((f) => f())
  setLanguage('en')
})

async function render(requests: IdentifierExport[]) {
  vi.spyOn(api, 'get').mockResolvedValue({ requests, allowance: { rows: 10_000, taken: 402 }, campaignThreshold: 0, validHours: 72 })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = mount(IdentifierExportsPage, {
    attachTo: document.body, global: { plugins: [[VueQueryPlugin, { queryClient }]], stubs: { RouterLink: true, PageHeader: true } },
  })
  close.push(() => { view.unmount(); queryClient.clear() })
  await flushPromises()
  return view
}
const press = async (view: Awaited<ReturnType<typeof render>>, words: string) => {
  await view.findAll('button').find((b) => b.text() === words)!.trigger('click')
  await flushPromises()
}

describe('identifier exports', () => {
  it.each(['en', 'fa'] as const)('names each file by the words of what it holds, in %s', async (language) => {
    setLanguage(language)
    const text = (await render([
      file(1, campaign('sunset', 'exposed')), file(2, campaign('sunset', 'not-assessable', 'unregistered-tac')),
      file(3, campaign('esim', 'capable', null, 'Samsung')), file(4, campaign('slots', 'one-slot')),
      file(5, { source: 'risk', rule: 'HighDeviceCount30', view: 'risk', asOf: '2026-10-31' }, { identifiers: ['imsi'] }),
      file(6, { source: 'explorer', dataset: 'Events', conditions: ['Brand', 'Date'] }, { identifiers: ['msisdn', 'imsi', 'imei'] }),
    ])).text()
    for (const code of ['exposed', 'not-assessable', 'unregistered-tac', 'capable', 'one-slot', 'HighDeviceCount30', 'Events'])
      expect(text).not.toMatch(new RegExp(`[:(]\\s*\\u2068?${code}\\b`))
    if (language === 'en') {
      expect(text).toContain('2G/3G sunset: Exposed: 2G/3G only')
      expect(text).toContain('Not assessable (A TAC the GSMA catalogue does not hold)')
      expect(text).toContain('eSIM: An eSIM-capable handset · Samsung')
      expect(text).toContain('names numbers, SIMs, and handsets')
      expect(text).toContain('filtered by Brand, Date')
    }
  })

  it('says what is left of the day before anything is asked for', async () => {
    expect((await render([])).text()).toContain('You may take out 10,000 rows a day; 402 used today.')
  })

  it('offers only what the server allows: a download, a decision, or taking back what still waits', async () => {
    const buttons = async (more: Partial<IdentifierExport>) => {
      const view = await render([file(1, campaign('sunset', 'exposed'), more)])
      const found = view.findAll('[role=row] button, tbody button').map((b) => b.text())
      close.pop()!()
      return found
    }
    expect(await buttons({ status: 'approved', canDownload: true })).toEqual(['Download'])
    expect(await buttons({ status: 'pending', canDecide: true })).toEqual(['Approve', 'Reject'])
    expect(await buttons({ status: 'pending' })).toEqual(['Withdraw'])
    expect(await buttons({ status: 'approved' })).toEqual([])
    expect(await buttons({ status: 'rejected' })).toEqual([])
  })

  it('shows who asked, how much and why before a decision, and sends the note with it', async () => {
    const view = await render([file(8, campaign('esim', 'capable'), { status: 'pending', canDecide: true, purpose: 'The eSIM offer of January' })])
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    await press(view, 'Reject')
    const dialog = view.get('dialog')
    expect(dialog.text()).toContain('Reject this file?')
    expect(dialog.text()).toContain('1,200 rows, asked for by test.reviewer: “The eSIM offer of January”')
    expect(post).not.toHaveBeenCalled()
    await dialog.get('textarea').setValue('  Narrow it to one city  ')
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(post).toHaveBeenCalledExactlyOnceWith('/api/v1/identifier-exports/8/reject', { note: 'Narrow it to one city' })
  })

  it('narrows to what waits for a decision', async () => {
    const view = await render([file(1, campaign('sunset', 'exposed'), { status: 'pending' }), file(2, campaign('esim', 'capable'))])
    expect(view.findAll('tbody tr')).toHaveLength(2)
    await press(view, 'Waiting (1)')
    expect(view.findAll('tbody tr')).toHaveLength(1)
    expect(view.text()).toContain('Exposed: 2G/3G only')
  })
})
