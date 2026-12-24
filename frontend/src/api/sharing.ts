import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'

/*
  Who a thing is shared with: a dashboard (ADR-016 §9), or a saved query (IM-10). Each has its own list of people and
  roles at `<its address>/grants`, with the same rules behind it, so the two share one dialog and these hooks.
*/

export type GrantLevel = 'viewer' | 'editor'

export interface Grant {
  id: number
  subjectType: 'user' | 'role'
  subjectId: number
  subjectName: string
  subjectDetail: string | null
  level: GrantLevel
  grantedAt: string
  grantedBy: string | null
}

export interface Grants {
  grants: Grant[]
  maxGrants: number
}

export const grantsKey = (path: string) => ['grants', path] as const

export function useGrants(path: MaybeRefOrGetter<string>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => grantsKey(toValue(path))),
    queryFn: ({ signal }) => api.get<Grants>(`${toValue(path)}/grants`, undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 0,
  })
}

/** `touched`: what else says with how many it is shared, and has to be read again after a change. */
export function useGrantChanges(path: MaybeRefOrGetter<string>, touched: MaybeRefOrGetter<QueryKey[]>) {
  const client = useQueryClient()
  const onSuccess = () => {
    for (const queryKey of [grantsKey(toValue(path)), ...toValue(touched)]) void client.invalidateQueries({ queryKey })
  }
  const add = useMutation({
    mutationFn: (input: { subjectType: 'user' | 'role'; subjectId: number; level: GrantLevel }) => api.post<Grant>(`${toValue(path)}/grants`, input), onSuccess,
  })
  const update = useMutation({
    mutationFn: ({ grantId, level }: { grantId: number; level: GrantLevel }) => api.put<Grant>(`${toValue(path)}/grants/${grantId}`, { level }), onSuccess,
  })
  const remove = useMutation({ mutationFn: (grantId: number) => api.delete<void>(`${toValue(path)}/grants/${grantId}`), onSuccess })
  return { add, update, remove }
}
