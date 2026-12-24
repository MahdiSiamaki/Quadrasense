import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'

/*
  What we add to the GSMA catalogue: our own tags on models (NF-09), the name each maker is counted under (IM-07), saved
  groups of models (NF-10), and where a model's users came from and went (IM-06). Mirrors Sqm.Contracts.Catalogue.
*/

/** What a GSMA record says of an ability; many records say nothing. */
export type Stated = 'yes' | 'no' | 'unknown'
export const ABILITIES = ['lte', 'fiveG', 'esim', 'satellite'] as const
export type Ability = (typeof ABILITIES)[number]

/** Which models: the catalogue's filters, a segment, and whatever else asks for "phones like these". Empty means any. */
export interface ModelFilter extends Partial<Record<Ability, Stated | ''>> {
  manufacturer?: string
  brand?: string
  deviceType?: string
  operatingSystem?: string
  simSlots?: '' | '1' | '2' | 'more'
  allocatedFrom?: string
  allocatedTo?: string
  tag?: string
}

export interface ModelTag {
  id: number
  name: string
  meaning: string
  models: number
  bindings: number
  changedBy: string
  changedAt: string
}

export interface Segment {
  id: number
  name: string
  description: string
  filter: ModelFilter
  models: number
  bindings: number
  sharePercent: number
  /** Its share at the last deliveries, oldest first. */
  trend: number[]
  author: string
  updatedAt: string
  /** Its author, or whoever keeps the catalogue. */
  canChange: boolean
  /** How many cards and saved queries use it. */
  usedBy: number
}

export interface SegmentSide extends Segment {
  handsets: number
  sims: number
  bindingsAtStart: number
  abilities: Record<Ability, number>
  top: { tac: string; brand: string | null; model: string; bindings: number }[]
}

export interface SegmentComparison {
  start: string
  sides: [SegmentSide, SegmentSide]
  both: { models: number; bindings: number }
  points: { sequence: number; date: string; first: number; second: number }[]
}

export interface VendorName {
  /** As GSMA registered it. */
  maker: string
  /** What it is counted as; null: under its own name, because nobody named it. */
  vendor: string | null
  models: number
  bindings: number
  /** A change that waits for the next file. */
  next: { vendor: string | null; by: string; at: string } | null
}

export interface ModelMoves {
  /** False until a planning run has counted changes. */
  built: boolean
  since: string
  model: string
  from: { total: number; rows: { tac: string | null; name: string; changes: number }[] }
  to: { total: number; rows: { tac: string | null; name: string; changes: number }[] }
}

const URL = '/api/v1/catalogue'
const KEY = ['catalogue'] as const

export function useModelTags(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({ queryKey: [...KEY, 'tags'], queryFn: ({ signal }) => api.get<ModelTag[]>(`${URL}/tags`, undefined, signal), enabled: computed(() => toValue(enabled)), staleTime: 60_000 })
}
export function useSegments(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({ queryKey: [...KEY, 'segments'], queryFn: ({ signal }) => api.get<Segment[]>(`${URL}/segments`, undefined, signal), enabled: computed(() => toValue(enabled)), staleTime: 60_000 })
}
export function useSegmentComparison(ids: MaybeRefOrGetter<[number, number] | null>) {
  return useQuery({
    queryKey: computed(() => [...KEY, 'segments', 'compare', toValue(ids)]), enabled: computed(() => toValue(ids) !== null),
    queryFn: ({ signal }) => api.get<SegmentComparison>(`${URL}/segments/compare`, { first: toValue(ids)![0], second: toValue(ids)![1] }, signal),
  })
}
export function useVendorNames() {
  return useQuery({ queryKey: [...KEY, 'vendors'], queryFn: ({ signal }) => api.get<VendorName[]>(`${URL}/vendors`, undefined, signal) })
}
export function useModelMoves(tac: MaybeRefOrGetter<string>, enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: computed(() => ['devices', 'moves', toValue(tac)]), queryFn: ({ signal }) => api.get<ModelMoves>(`/api/v1/devices/${toValue(tac)}/moves`, undefined, signal), enabled: computed(() => toValue(enabled)), staleTime: 5 * 60_000,
  })
}

/** Every change here also changes what the catalogue lists, so its pages are read again. */
function useChange<T, R = void>(send: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: KEY })
      void client.invalidateQueries({ queryKey: ['devices'] })
    },
  })
}
export const useSaveTag = () => useChange(({ id, ...body }: { id?: number; name: string; meaning: string }) => (id ? api.put<ModelTag>(`${URL}/tags/${id}`, body) : api.post<ModelTag>(`${URL}/tags`, body)))
export const useDeleteTag = () => useChange((id: number) => api.delete<void>(`${URL}/tags/${id}`))
/** Gives a tag to models, or takes it from every model the list leaves out. */
export const useTagModels = () => useChange(({ id, ...body }: { id: number; tacs: string[]; source: string; replace: boolean }) => api.post<{ given: number; unknown: string[] }>(`${URL}/tags/${id}/models`, body))
export const useUntagModel = () => useChange(({ id, tac }: { id: number; tac: string }) => api.delete<void>(`${URL}/tags/${id}/models/${tac}`))
export const useSaveSegment = () => useChange(({ id, ...body }: { id?: number; name: string; description: string; filter: ModelFilter }) => (id ? api.put<Segment>(`${URL}/segments/${id}`, body) : api.post<Segment>(`${URL}/segments`, body)))
export const useDeleteSegment = () => useChange((id: number) => api.delete<void>(`${URL}/segments/${id}`))
export const useNameVendor = () => useChange((body: { maker: string; vendor: string | null }) => api.put<VendorName>(`${URL}/vendors`, body))
