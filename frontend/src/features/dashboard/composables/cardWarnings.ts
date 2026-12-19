import { computed, inject, onBeforeUnmount, provide, shallowReactive, watch, type InjectionKey, type Ref } from 'vue'
import type { RiskStatus } from '@/api/risk'

const WARNINGS: InjectionKey<Map<symbol, RiskStatus> | null> = Symbol('dashboard-warnings')
export const CARD_STATUS: InjectionKey<Ref<RiskStatus | undefined>> = Symbol('card-risk-status')

function identity(status: RiskStatus) {
  return status.ready
    ? JSON.stringify([status.run?.asOf, status.run?.staleCode, status.run?.stale])
    : JSON.stringify([status.notReadyCode, status.notReady, status.settingsProblems])
}

export function provideWarnings() {
  const sources = shallowReactive(new Map<symbol, RiskStatus>())
  provide(WARNINGS, sources)
  return computed(() => {
    const seen = new Set<string>()
    const shared = new Map<string, RiskStatus>()
    for (const status of sources.values()) {
      const key = identity(status)
      if (seen.has(key)) shared.set(key, status)
      seen.add(key)
    }
    return shared
  })
}

export function standaloneCard() {
  provide(WARNINGS, null)
}

/** Observe the responses already used by the permitted, mounted widgets. */
export function useCardWarning(status: () => RiskStatus | undefined) {
  const sources = inject(WARNINGS, null)
  const card = inject(CARD_STATUS, null)
  const id = Symbol()
  watch(status, value => {
    if (card) card.value = value
    if (value && (!value.ready || value.run?.stale)) sources?.set(id, value)
    else sources?.delete(id)
  }, { immediate: true })
  onBeforeUnmount(() => {
    sources?.delete(id)
    if (card) card.value = undefined
  })
  return computed(() => {
    const current = status()
    if (!current || !sources) return false
    return [...sources].some(([other, value]) => id !== other && identity(value) === identity(current))
  })
}
