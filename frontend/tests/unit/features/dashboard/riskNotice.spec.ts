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

it('explains unavailable risk figures while keeping unrecognised diagnostics visible', async () => {
  const pending = { ...status, ready: false, notReady: 'Original explanation', notReadyCode: 'risk.notComputed' }
  const view = mount(RiskNotice, { props: { status: pending }, global: { plugins: [i18n] } })
  expect(view.text()).toBe(pending.notReady)
  setLanguage('fa')
  await nextTick()
  expect(view.text()).toBe(fa.service.riskNotComputed)
  await view.setProps({ status: { ...pending, notReadyCode: 'risk.notDeployed' } })
  expect(view.text()).toBe(fa.service.riskNotDeployed)
  await view.setProps({ status: { ...pending, notReadyCode: 'risk.notCalibrated' } })
  expect(view.text()).toBe(fa.service.riskNotCalibrated)
  await view.setProps({ status: { ...pending, notReadyCode: 'risk.invalidSettings', settingsProblems: [
    'Risk:Thresholds:HighDeviceCount30 is 2, below the storage floor 8: values between them are not stored.',
    en.service.riskDefectSetting, 'Unknown diagnostic',
  ] } })
  for (const word of ['HighDeviceCount30', '۲', '۸', fa.service.riskDefectSetting, 'Unknown diagnostic'])
    expect(view.text()).toContain(word)
})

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
