import { afterEach, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { RiskStatus } from '@/api/risk'
import RiskNotice from '@/features/dashboard/widgets/risk/RiskNotice.vue'
import { i18n, setLanguage } from '@/i18n'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'

enableAutoUnmount(afterEach)
afterEach(() => setLanguage('en'))

const run = {
  asOf: '2026-03-16', publishedAt: '2026-03-17T00:00:00Z',
  stale: en.service.riskMeasuresChanged, staleCode: 'risk.measuresChanged',
}
const status: RiskStatus = {
  run, ready: true, calibrated: true, notReady: null, ruleSetVersion: 'v1',
  maxDefectShare: null, dataThrough: null, rules: [], deviceTypes: [],
}

it('reads the risk warning on a dashboard in the active language, including older responses', async () => {
  const view = mount(RiskNotice, { props: { status }, global: { plugins: [i18n] } })
  expect(view.text()).toContain(run.stale)
  setLanguage('fa')
  await nextTick()
  expect(view.text()).toContain(fa.service.riskMeasuresChanged)
  expect(view.text()).not.toContain(run.stale)
  await view.setProps({ status: { ...status, run: { ...run, stale: 'Revised wording' } } })
  expect(view.text()).toContain(fa.service.riskMeasuresChanged)
  await view.setProps({ status: { ...status, run: { ...run, staleCode: null } } })
  expect(view.text()).toContain(fa.service.riskMeasuresChanged)
  await view.setProps({ status: { ...status, run: { ...run, stale: 'Unrecognised diagnostic', staleCode: null } } })
  expect(view.text()).toContain('Unrecognised diagnostic')
})
