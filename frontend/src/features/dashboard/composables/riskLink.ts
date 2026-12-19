import type { RiskListKind } from '@/api/risk'

export function listTab(list: RiskListKind) {
  return list === 'Sims' ? 'sim' : list === 'Numbers' ? 'number' : 'imei'
}
