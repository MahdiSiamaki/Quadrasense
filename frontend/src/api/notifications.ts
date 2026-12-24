import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { AlertRule } from './alerts'
import { api } from './client'
import type { KpiMetric } from '@/features/dashboard/widgets/overview/kpiMetrics'

/*
  What the product tells a person about. Mirrors Sqm.Contracts.Notifications.

  The server sends what happened and its figures; the sentence is written here, in the reader's
  language. A fact is a day, a count, a file or a colleague's name - never a subscriber's identifier.
*/

export const NOTIFICATION_KINDS = [
  'feedLate',
  'feedMissing',
  'importFailed',
  'importHeld',
  'dayFlagged',
  'riskReady',
  'planningReady',
  'exportWaiting',
  'exportDecided',
  'backupOverdue',
  'figureReached',
  'reportReady',
  'caseGiven',
  'caseSecond',
  'watchChanged',
  'reviewDue',
] as const

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

/** Only the ones its kind has; the server writes the others as null. */
export interface NotificationFacts {
  day?: string | null
  n?: number | null
  file?: string | null
  person?: string | null
  /** The checks that flagged a day, by code. */
  checks?: string[] | null
  decision?: 'approved' | 'rejected' | null
  /** A figure this person asked about (NF-14): which, its rule, and what it is now. */
  metric?: KpiMetric | null
  rule?: AlertRule | null
  limit?: number | null
  figure?: number | null
  /** A case's own number; it is written C-1042. */
  caseNumber?: number | null
}

export interface Notification {
  id: number
  kind: NotificationKind
  raisedAt: string
  read: boolean
  facts: NotificationFacts
  /** The page it is about: a path in this application. */
  to: string
}

export interface NotificationList {
  /** The last 30 days, newest first. */
  items: Notification[]
  unread: number
}

export interface NotificationChoices {
  /** Only what this person's permissions let them be told. */
  kinds: { kind: NotificationKind; on: boolean }[]
}

const LIST = ['notifications'] as const
const CHOICES = ['notifications', 'choices'] as const

export function useNotifications() {
  return useQuery({
    queryKey: LIST,
    queryFn: ({ signal }) => api.get<NotificationList>('/api/v1/notifications', undefined, signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

/** Marks these as read, or all of them. The panel changes at once; the server's answer follows. */
export function useMarkRead() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[] | null) => api.post<void>('/api/v1/notifications/read', { ids }),
    onMutate: (ids) => {
      client.setQueryData<NotificationList>(LIST, (list) => {
        if (!list) return list
        const items = list.items.map((n) => (ids === null || ids.includes(n.id) ? { ...n, read: true } : n))
        return { items, unread: items.filter((n) => !n.read).length }
      })
    },
    onError: () => client.invalidateQueries({ queryKey: LIST, exact: true }),
  })
}

export function useNotificationChoices() {
  return useQuery({
    queryKey: CHOICES,
    queryFn: ({ signal }) => api.get<NotificationChoices>('/api/v1/notifications/choices', undefined, signal),
    staleTime: 5 * 60_000,
  })
}

export function useSaveNotificationChoices() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (off: NotificationKind[]) => api.put<void>('/api/v1/notifications/choices', { off }),
    onMutate: (off) => {
      const before = client.getQueryData<NotificationChoices>(CHOICES)
      client.setQueryData<NotificationChoices>(CHOICES, (choices) =>
        choices && { kinds: choices.kinds.map((k) => ({ ...k, on: !off.includes(k.kind) })) })
      return before
    },
    onError: (_error, _off, before) => {
      if (before) client.setQueryData(CHOICES, before)
    },
    onSettled: () => client.invalidateQueries({ queryKey: LIST, exact: true }),
  })
}
