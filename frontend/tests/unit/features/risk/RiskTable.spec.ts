import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RiskTable from '@/features/risk/RiskTable.vue'
import type { RiskListResult, RiskRow } from '@/api/risk'

const cases = [
  ['SharedImeiSims30', 'imei', 'sims30 numbers30 maxSimsOneDay30 addDays30', 'sims30Raw'],
  ['SharedImeiNumbers30', 'imei', 'numbers30 sims30 maxSimsOneDay30 addDays30', ''],
  ['SharedImeiSimsEver', 'imei', 'simsEver numbersEver notRemovedDated notRemovedDump', null],
  ['SharedImeiSimsNotRemoved', 'imei', 'notRemovedDated simsEver numbersEver notRemovedDump', null],
  ['HighDeviceCount30', 'imsi', 'imeis30 tacs20 maxImeisOneDay30 addDays30', 'imeis30Raw'],
  ['RapidDeviceChange7', 'imsi', 'imeis7 tacs20 maxImeisOneDay30 addDays30', 'imeis7Raw'],
  ['Randomisation20', 'imsi', 'imeis20 tacs20 maxImeisOneDay30 addDays30', ''],
  ['RepeatedSimChange7', 'msisdn', 'changes7 changes7Raw lastChange', 'changes7Raw'],
] as const

function list(rule: string, kind: RiskListResult['kind'], names: string[], quality = false): RiskListResult {
  const values = Object.fromEntries([...names, 'addsSetAside30'].map((name, i) => [name, name === 'lastChange' ? null : i + 1]))
  const rows = ['00000000000001', '00000000000002'].map<RiskRow>(key => ({
    key, values, drillable: true, reasons: [], assessable: true, level: 'Anomaly',
  }))
  return {
    rule, view: quality ? 'dataQuality' : 'risk', kind, threshold: 4, tacsThreshold: null, overridden: false,
    rows, page: 1, total: 2, reachable: 2, pageSize: 50, masked: false, elapsedMs: 1, asOf: '2026-10-10',
    ruleSetVersion: 'sample', columns: Object.keys(values).map(name => ({ name, label: name, type: 'Number' })),
  }
}

it('leads with the actual sort measure in every list and moves two columns to the detail beside a history', async () => {
  for (const [rule, kind, names, raw] of cases) {
    for (const quality of raw === null ? [false] : [false, true]) {
      const expected = names.split(' ')
      if (quality && raw) expected.unshift(...[raw].filter(name => !expected.includes(name)))
      if (quality && raw === 'changes7Raw') expected.splice(0, 2, raw, 'changes7')
      const page = list(rule, kind, expected, quality)
      const table = mount(RiskTable, { props: { label: rule, page } })
      const keys = () => (table.findComponent({ name: 'DataTable' }).props('columns') as { key: string }[]).map(c => c.key)
      const prefix = kind === 'imei' ? ['level', 'key', 'device'] : ['level', 'key']
      expect(keys()).toEqual([...prefix, ...expected])
      expect(table.get('[aria-sort="descending"]').element).toBe(table.findAll('th')[prefix.length + 1]!.element)
      await table.setProps({ compact: true })
      expect(keys()).toEqual([...prefix, ...expected.slice(0, -2)])
      await table.get('[aria-expanded]').trigger('click')
      expect(table.findAll('dl dt')).toHaveLength(3)
      table.unmount()
    }
  }
})

it('keeps the identifier action separate from native keyboard activation and row clicks', async () => {
  const page = list('SharedImeiSims30', 'imei', [])
  const table = mount(RiskTable, { attachTo: document.body, props: { label: 'IMEI', page } })
  await table.get('tbody th button').trigger('click')
  expect(table.emitted('drill')).toEqual([[page.rows[0]!.key]])
  expect(table.find('dl').exists()).toBe(false)
  const buttons = table.findAll('button[aria-expanded]')
  const first = buttons[0]!
  expect(first.attributes('aria-label')).toContain(page.rows[0]!.key)
  ;(first.element as HTMLButtonElement).focus()
  expect(document.activeElement).toBe(first.element)
  // Native keyboard activation dispatches a click with no pointer clicks.
  await first.trigger('click', { detail: 0 })
  await table.findAll('tbody tr').at(-1)!.trigger('click')
  expect(table.findAll('dl')).toHaveLength(2)
  expect(buttons.every(b => b.attributes('aria-expanded') === 'true')).toBe(true)
  table.unmount()
})

it('distinguishes identical masked labels without offering either action', async () => {
  const page = list('SharedImeiSimsEver', 'imei', [])
  page.masked = true
  page.rows.forEach(row => { row.drillable = false; row.key = '0000******0000' })
  const table = mount(RiskTable, { props: { label: 'IMEI', page } })
  await table.get('tbody tr').trigger('click')
  expect(table.findAll('dl')).toHaveLength(1)
  expect(table.findAll('tbody button')).toHaveLength(2)
  await table.setProps({ page: { ...page, page: 2 } })
  expect(table.find('dl').exists()).toBe(false)
})
