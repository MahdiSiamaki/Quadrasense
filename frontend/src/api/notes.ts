import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'

/*
  Notes on days, shared by everyone who sees a chart by day. Mirrors Sqm.Contracts.Notes.

  A person's note is their own words. The product's notes are facts - a GSMA version taken into use, a
  figure counted another way - and are written here, in the reader's language.
*/

export interface ChartNote {
  id: number
  day: string
  kind: 'person' | 'gsmaVersion' | 'countingMethod'
  text: string | null
  facts: { version?: string | null }
  author: string | null
  /** Whether this person wrote it, and so may remove it. */
  mine: boolean
}

export const NOTE_LENGTH = 120

const NOTES = ['notes'] as const

export function useNotes(options: { enabled?: MaybeRefOrGetter<boolean> } = {}) {
  return useQuery({
    queryKey: NOTES,
    queryFn: ({ signal }) => api.get<ChartNote[]>('/api/v1/notes', undefined, signal),
    staleTime: 5 * 60_000,
    enabled: computed(() => toValue(options.enabled ?? true)),
  })
}

export function useNoteActions() {
  const client = useQueryClient()
  const invalidate = () => client.invalidateQueries({ queryKey: NOTES })
  const add = useMutation({
    mutationFn: (note: { day: string; text: string }) => api.post<{ id: number }>('/api/v1/notes', note),
    onSuccess: invalidate,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.delete<void>(`/api/v1/notes/${id}`),
    onSuccess: invalidate,
  })
  return { add, remove }
}
