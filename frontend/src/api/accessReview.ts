import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { RoleRef } from './admin'
import { api } from './client'

/**
 * The access review (NF-26): twice a year somebody who manages users looks at every account and either keeps what
 * it may do or changes it. Nothing is taken away by itself, not even when the review is late.
 */
export type ReviewDecision = 'kept' | 'changed' | 'deactivated'

export interface ReviewRow {
  id: number
  name: string
  jobTitle: string | null
  roles: RoleRef[]
  lastLoginAt: string | null
  /** Permissions held, by role or directly. */
  held: number
  /** Held, their use is written down, and not used since the last review. */
  unused: string[]
  /** Held, and marked as sensitive. */
  sensitive: string[]
  /** Held, but only opens a page: nothing says whether it is used. */
  unrecorded: number
  exceptions: { code: string; effect: 'grant' | 'deny'; reason: string | null }[]
  decision: { kind: ReviewDecision; by: string; at: string; before: RoleRef[] | null } | null
}

export interface AccessReview { id: number; opened: string; due: string; since: string; rows: ReviewRow[] }
export interface PastReview { id: number; opened: string; closed: string; by: string[]; people: number; kept: number; changed: number; deactivated: number }
export interface AccessReviews { current: AccessReview | null; next: string; past: PastReview[] }

const KEY = ['access-review'] as const

export function useAccessReviews(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => api.get<AccessReviews>('/api/v1/access-review', undefined, signal),
    enabled: computed(() => toValue(enabled)),
  })
}

function useReviewAction<T>(send: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: () => client.invalidateQueries({ queryKey: KEY }) })
}
export const useKeepAccess = () => useReviewAction((user: number) => api.post<void>('/api/v1/access-review/keep', { user }))
export const useUndoKeep = () => useReviewAction((user: number) => api.post<void>('/api/v1/access-review/undo', { user }))
export const useCloseReview = () => useReviewAction((id: number) => api.post<void>(`/api/v1/access-review/${id}/close`, {}))
