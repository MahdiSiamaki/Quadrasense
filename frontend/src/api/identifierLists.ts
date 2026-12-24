import { useMutation } from '@tanstack/vue-query'
import { api } from './client'
import type { IdentifierKind } from './identifierExports'
import type { PairRule } from './relationships'
import type { RiskLevel } from './risk'

/*
  Several identifiers at once: a pasted list (IM-09), and two side by side (IM-12). Mirrors Sqm.Contracts.Lookup.

  Mutations, like every lookup: somebody asks, it is audited with how many - never which - and it does not run again by
  itself. The identifiers travel in the body.
*/

/** The most a list may hold in one lookup. The server refuses a longer one. */
export const MOST_IDENTIFIERS = 1_000

export interface ListedIdentifier {
  kind: IdentifierKind
  value: string
  /** False when it is well formed and nowhere in the data: it has a line too. */
  found: boolean
  numbers: number
  sims: number
  handsets: number
  brand: string | null
  model: string | null
  lastChange: string | null
}

export interface IdentifierList {
  rows: ListedIdentifier[]
  asOf: string
  masked: boolean
}

export function useIdentifierList() {
  return useMutation({ mutationFn: (identifiers: string[]) => api.post<IdentifierList>('/api/v1/lookup/list', { identifiers }) })
}

export interface Side {
  kind: IdentifierKind
  value: string
  found: boolean
  bindings: number
  activeBindings: number
  numbers: number
  sims: number
  handsets: number
  firstSeen: string | null
  firstSeenIsDumpWindow: boolean
  lastChange: string | null
  brand: string | null
  model: string | null
  level: RiskLevel | null
}

/** `from` null: held since before the daily files; `to` null: held now. */
export interface Held {
  from: string | null
  to: string | null
}

export interface Shared {
  kind: IdentifierKind
  value: string
  brand: string | null
  model: string | null
  first: Held
  second: Held
  /** Days between the two; 0 when they were with it at the same time. */
  daysApart: number
}

export interface Comparison {
  first: Side
  second: Side
  shared: Shared[]
  /** Shared ones beyond those listed. */
  more: number
  /** Set when the two are the two IMEIs of one phone. */
  pair: PairRule | null
}

export function useComparison() {
  return useMutation({ mutationFn: (pair: { first: string; second: string }) => api.post<Comparison>('/api/v1/lookup/compare', pair) })
}
