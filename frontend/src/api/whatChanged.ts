import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { QueryGate } from './dashboard'

/*
  What moved in the data, and what moved it (NF-16). The server picks the movements and sends their figures; the sentence is
  written here, in the reader's language. Worked out from tables that are there already: the days, the makers' movement, new
  models, the risk run and the checks. Nothing in it is guessed: a cause is named only where the figures add up to it.
*/
export type Period = 'day' | 'week' | 'month'

export type ChangeFact =
  | { kind: 'population'; change: number; percent: number; total: number }
  /** A maker that made up most of the network's own change. `models` are the ones that moved most in it. */
  | { kind: 'maker'; vendor: string; change: number; share: number; models: string[] }
  | { kind: 'model'; tac: string; name: string; percent: number; total: number }
  | { kind: 'entered'; tac: string; name: string; place: number }
  | { kind: 'newModel'; tac: string; name: string; handsets: number }
  | { kind: 'busyDay'; what: 'simChanges' | 'handsetChanges'; day: string; count: number; times: number; flagged: boolean }
  | { kind: 'risk'; entries: number; rule: string; ofRule: number }

export interface WhatChanged {
  from: string
  to: string
  /** The largest first. Empty when nothing moved by more than usual. */
  facts: ChangeFact[]
}

export function useWhatChanged(period: MaybeRefOrGetter<Period>, options: QueryGate = {}) {
  return useQuery({
    queryKey: computed(() => ['what-changed', toValue(period)] as const),
    queryFn: ({ signal }) => api.get<WhatChanged>('/api/v1/dashboard/what-changed', { period: toValue(period) }, signal),
    enabled: computed(() => toValue(options.enabled ?? true)),
    staleTime: 5 * 60_000,
  })
}
