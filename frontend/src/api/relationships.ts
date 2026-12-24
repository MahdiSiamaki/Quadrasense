import { useMutation } from '@tanstack/vue-query'
import { api } from './client'
import type { RiskLevel } from './risk'

/** Which of the three identifiers a node is. */
export type RelatedKind = 'Msisdn' | 'Imsi' | 'Imei'

/** One identifier connected to the one being explored. */
export interface RelatedNode {
  value: string
  kind: RelatedKind
  /** How many bindings join it to the centre. */
  bindings: number
  /** How many of those are still in force. */
  activeBindings: number
  /**
   * The day a daily file last said anything about it.
   *
   * Null means no daily file ever has: it is present only because the initial dump listed it and
   * nothing has removed it since. That is a real answer, not a missing one.
   */
  lastConfirmed: string | null
  tac?: string | null
  brand?: string | null
  marketingName?: string | null
  deviceType?: string | null
}

/**
 * Two IMEIs shown to be the two radios of one physical handset.
 *
 * `sharedSubscribers` is the evidence, not a detail: it is the number of phone numbers seen on
 * both, and it is what separates a real pair from two handsets that merely came off the line one
 * after another.
 */
export interface PairedHandset {
  imei: string
  marketingName: string | null
  sharedSubscribers: number
  /** Which rule says these two are one phone. `general` and `iphone` are likely, the others measured for the model. */
  rule: PairRule
  /** On how many phones of the model the rule was seen; null where nothing was learned for it. */
  phonesLearned: number | null
  /** The fixed distance between the two serial numbers, for `step` and `twinStep`. */
  step: number | null
}

export type PairRule = 'nextSerial' | 'twinTac' | 'twinStep' | 'step' | 'general' | 'iphone'

export interface RelationshipGraph {
  centre: string
  kind: RelatedKind
  /** False when the identifier is well-formed but appears nowhere in the data. */
  found: boolean
  subscribers: RelatedNode[]
  sims: RelatedNode[]
  handsets: RelatedNode[]
  paired: PairedHandset[]
  /** Sections the caller may not see, named rather than silently returned empty. */
  withheld: string[]
  truncated: boolean
  elapsedMs: number
  rowsExamined: number
  /**
   * Whether the neighbours' identifiers are complete. Masked when the caller lacks
   * identifier.reveal; a masked value cannot be explored further.
   */
  identifiers: 'Masked' | 'Full'
}

/** A SIM or a handset in the picture of links, or the number the picture starts from. */
export interface PictureNode {
  id: string
  kind: RelatedKind
  value: string
  /** Steps from the start: 0 is the start itself. */
  step: number
  /** A SIM's newest number. */
  number?: string | null
  brand?: string | null
  model?: string | null
  /** Two IMEIs known to be one phone stand as one. */
  pair?: string | null
  level?: RiskLevel | null
  caseId?: number | null
}

export interface LinkPicture {
  steps: number
  nodes: PictureNode[]
  links: { from: string; to: string; active: boolean }[]
  /** What a crowded one has beyond the ones drawn: counted, not drawn. */
  folded: { of: string; step: number; kind: RelatedKind; count: number }[]
  /** The most that are drawn. */
  most: number
  identifiers: 'Masked' | 'Full'
}

/** From a SIM to its handsets, to their other SIMs, and once more (NF-05). One audited lookup, whatever the steps. */
export function useLinkPicture() {
  return useMutation({
    mutationFn: (request: { identifier: string; steps: number }) => api.post<LinkPicture>('/api/v1/relationships/picture', request),
  })
}

/**
 * Explore one identifier.
 *
 * POST, and a mutation rather than a query, for the same reason the subscriber lookup is: the
 * identifier must not reach a URL, and therefore must not reach server access logs, proxy logs or
 * browser history. A cached query keyed on the identifier would also keep it in memory across
 * navigations, which is the opposite of what this data wants.
 */
export function useRelationshipExplorer() {
  return useMutation({
    mutationFn: (identifier: string) =>
      api.post<RelationshipGraph>('/api/v1/relationships/explore', { identifier }),
  })
}
