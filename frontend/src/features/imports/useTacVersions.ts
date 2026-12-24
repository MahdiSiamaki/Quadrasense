import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { api } from '@/api/client'

/** Lifecycle of a TAC dataset version. */
export type TacStatus = 'Draft' | 'Processing' | 'Ready' | 'Active' | 'Superseded' | 'Failed'

export interface TacActivation {
  tacVersionId: number
  versionLabel: string
  replacedVersionLabel: string | null
  message: string
  messageCode?: string
}

export interface TacVersion {
  id: number
  jobId: number
  versionLabel: string
  datasetDate: string | null
  status: TacStatus
  rowCount: number | null
  diffAgainstId: number | null
  tacsAdded: number | null
  tacsUpdated: number | null
  tacsRemoved: number | null
  tacsUnchanged: number | null
  createdAt: string
  activatedAt: string | null
  activatedBy: string | null
  supersededAt: string | null
}

/** `enabled`, as for useFreshness: the list needs import.view, and a 403 is audited. */
export function useTacVersions(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: ['tac-versions'],
    queryFn: ({ signal }) => api.get<TacVersion[]>('/api/v1/tac-versions', undefined, signal),
    staleTime: 60_000,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })
}

/**
 * Activation.
 *
 * Invalidates the dashboard queries as well as the version list, because activating a version
 * changes the manufacturer and model behind every figure on the dashboard. Refreshing only the
 * list would leave the rest of the product showing the previous mapping with nothing to say so.
 */
/** What a version does to the figures, counted in bindings before it is activated (IM-22). */
export interface TacEffect {
  bindings: number
  /** Active bindings whose model, maker, type or abilities change. */
  moved: number
  kinds: { kind: 'new' | 'removed' | 'name' | 'maker' | 'type' | 'abilities'; tacs: number; seen: number; bindings: number }[]
  /** Shares of all active bindings, in per cent, that move by a hundredth of a point or more. */
  figures: { key: 'coverage' | 'smartphones' | 'lte' | 'nr' | 'esim' | 'iot'; before: number; after: number }[]
  models: { tac: string; field: 'model' | 'maker' | 'type' | 'esim' | 'nr' | 'lte'; before: string | null; after: string | null; bindings: number }[]
  /** How long the work after an activation took the last time, in minutes. */
  rebuild: { marts: number; planning: number }
}

export function useTacEffect(id: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: ['tac-versions', computed(() => toValue(id)), 'effect'],
    queryFn: ({ signal }) => api.get<TacEffect>(`/api/v1/tac-versions/${toValue(id)}/effect`, undefined, signal),
    enabled: computed(() => toValue(id) !== null),
    staleTime: 60_000,
  })
}

export function useActivateTacVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: number) =>
      api.post<TacActivation>(
        `/api/v1/tac-versions/${id}/activate`,
        {},
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tac-versions'] })
      void queryClient.invalidateQueries({ queryKey: ['kpi'] })
      void queryClient.invalidateQueries({ queryKey: ['top'] })
      void queryClient.invalidateQueries({ queryKey: ['distribution'] })
    },
  })
}
