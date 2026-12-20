import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { setLanguage } from '@/i18n'

/*
  A campaign list keeps the codes of the class and reason it was cut from. The page names each in the
  words Planning used when it was requested, in either language - never the code itself, which once read
  "2G/3G sunset: exposed" and, on a Persian page, ran back to front.
*/
const request = (id: number, view: 'sunset' | 'esim', cls: string, reason: string | null, vendor: string | null = null) => ({
  id, view, class: cls, reason, filter: { vendor, model: null, deviceType: null }, asOfSequence: 236, asOfDate: '2026-10-31',
  rowCount: 1200, purpose: 'Test', requestedBy: 'test.reviewer', requestedAt: '2026-12-01T08:00:00Z', needsApproval: false,
  status: 'approved', decidedBy: null, decidedAt: null, decisionNote: null, expiresAt: null, downloads: 0, canDownload: false, canDecide: false,
})
const query = (value: unknown) => ({ data: ref(value), isPending: ref(false), isError: ref(false), error: ref(null), refetch: vi.fn() })
const mutation = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: ref(false), isError: ref(false), error: ref(null), reset: vi.fn() })

vi.mock('@/api/campaigns', async (original) => ({
  ...(await original<object>()),
  useCampaignExports: () => query({
    approvalThreshold: 0, validHours: 24,
    requests: [request(1, 'sunset', 'exposed', null), request(2, 'sunset', 'not-assessable', 'unregistered-tac'), request(3, 'esim', 'capable', null, 'Samsung')],
  }),
  useDecideCampaignExport: mutation,
  useDownloadCampaignExport: mutation,
  useWithdrawCampaignExport: mutation,
}))

const { default: CampaignListsPage } = await import('@/features/planning/CampaignListsPage.vue')

describe('campaign lists', () => {
  it.each(['en', 'fa'] as const)('name each list by the words of its class and reason, in %s', async (language) => {
    setLanguage(language)
    const text = mount(CampaignListsPage, { global: { stubs: { RouterLink: true } } }).text()
    for (const code of ['exposed', 'not-assessable', 'unregistered-tac', 'capable']) expect(text).not.toMatch(new RegExp(`[:(]\\s*${code}\\b`))
    if (language === 'en') {
      expect(text).toContain('2G/3G sunset: Exposed: 2G/3G only')
      expect(text).toContain('Not assessable (A TAC the GSMA catalogue does not hold)')
      expect(text).toContain('An eSIM-capable handset - \u2068Samsung\u2069')
    }
    setLanguage('en')
  })
})
