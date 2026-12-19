import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { api } from './client'
import type { SessionInfo } from './auth'

/*
  Users, roles, permissions and the audit log.

  Mirrors Sqm.Application.Identity. The one shape worth reading carefully is PermissionResolution:
  it carries not just whether a user holds a permission but WHY, because "why can she export?"
  and "I removed her lookup access, why does she still have it?" are the only two questions
  anyone ever asks of an access-control screen.
*/

export interface RoleRef {
  id: number
  code: string
  displayName: string
}

export interface UserSummary {
  id: number
  username: string
  displayName: string
  email: string | null
  jobTitle: string | null
  provider: string
  isActive: boolean
  /** Temporarily locked out by failed sign-ins. Distinct from deactivated. */
  isLocked: boolean
  lastLoginAt: string | null
  createdAt: string
  roles: RoleRef[]
}

export interface UserPage {
  items: UserSummary[]
  total: number
  page: number
  pageSize: number
}

/** One permission, and the complete account of why this user does or does not have it. */
export interface PermissionResolution {
  code: string
  category: string
  displayName: string
  description: string
  /** Shown with a warning when granting. Never a security control. */
  isDangerous: boolean
  isGranted: boolean
  /** Display names of the roles carrying it. Empty when none do. */
  grantedByRoles: string[]
  grantedDirectly: boolean
  /** Overrides everything above. */
  deniedDirectly: boolean
  overrideReason: string | null
}

export interface UserDetail {
  id: number
  username: string
  displayName: string
  email: string | null
  jobTitle: string | null
  phone: string | null
  provider: string
  isActive: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  previousLoginAt: string | null
  lastLoginIp: string | null
  failedLoginCount: number
  lockedUntil: string | null
  passwordUpdatedAt: string | null
  deactivatedAt: string | null
  deactivatedBy: string | null
  deactivationReason: string | null
  createdAt: string
  createdBy: string | null
  updatedAt: string
  updatedBy: string | null
  roles: RoleRef[]
  /** Every permission in the catalogue, granted or not. */
  permissions: PermissionResolution[]
  activeSessions: number
  emailVerifiedAt: string | null
  phoneVerifiedAt: string | null
  twoStepEnabledAt: string | null
}

export interface PermissionDefinition {
  code: string
  category: string
  displayName: string
  description: string
  isDangerous: boolean
  sortOrder: number
}

export interface RoleDetail {
  id: number
  code: string
  displayName: string
  description: string
  /** Built-in. Cannot be deleted or renamed by code; its permissions remain editable. */
  isSystem: boolean
  memberCount: number
  permissionCodes: string[]
  createdAt: string
  createdBy: string | null
  updatedAt: string
  updatedBy: string | null
  /** Members must set up two-step sign-in before they can use anything else. */
  twoStepRequired: boolean
}

export interface AuditRecord {
  entryId: string
  occurredAt: string
  actorUserId: number | null
  actorName: string
  action: string
  category: string
  outcome: 'success' | 'failure' | 'denied'
  targetType: string | null
  targetId: string | null
  targetName: string | null
  sourceIp: string | null
  correlationId: string | null
  /** Raw JSON, rendered on demand. */
  detail: string | null
}

export interface AuditPage {
  items: AuditRecord[]
  failures: number
  denials: number
  total: number
  page: number
  pageSize: number
}

export interface UserFilters {
  search?: string
  role?: string
  active?: boolean
  sort?: 'displayName' | 'lastLogin' | 'created'
  page?: number
  pageSize?: number
}

export interface AuditFilters {
  actor?: string
  sourceIp?: string
  correlationId?: string
  search?: string
  action?: string
  category?: string
  outcome?: string
  actorUserId?: number
  from?: string
  to?: string
  page?: number
  pageSize?: number
}

// ---------------------------------------------------------------- users

export function useUsers(filters: MaybeRefOrGetter<UserFilters>) {
  return useQuery({
    queryKey: ['users', computed(() => toValue(filters))],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api.get<UserPage>('/api/v1/users/', { ...toValue(filters) }, signal),
    staleTime: 15_000,
  })
}

/**
 * How many active accounts can manage both users and roles. The guard keeps it above zero; one is
 * worth a warning, because losing that account leaves only the command-line reset (ADR-027).
 */
export function useAdministratorCount(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['users', 'administrators'],
    queryFn: ({ signal }) =>
      api.get<{ count: number }>('/api/v1/users/administrators', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 60_000,
  })
}

export function useUser(id: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: ['user', computed(() => toValue(id))],
    queryFn: ({ signal }) =>
      api.get<UserDetail>(`/api/v1/users/${toValue(id)}`, undefined, signal),
    enabled: computed(() => toValue(id) !== null),
  })
}

export function useUserSessions(id: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: ['user-sessions', computed(() => toValue(id))],
    queryFn: ({ signal }) =>
      api.get<SessionInfo[]>(`/api/v1/users/${toValue(id)}/sessions`, undefined, signal),
    enabled: computed(() => toValue(id) !== null),
  })
}

/**
 * Invalidates everything a change to one user can affect.
 *
 * Roles carry member counts and the user list shows role chips, so a role assignment changes
 * three screens. Invalidating each explicitly is more code than clearing the cache and far less
 * disruptive: clearing would blank the dashboard behind a modal.
 */
function invalidateUser(client: ReturnType<typeof useQueryClient>, id?: number) {
  client.invalidateQueries({ queryKey: ['users'] })
  client.invalidateQueries({ queryKey: ['roles'] })
  if (id !== undefined) {
    client.invalidateQueries({ queryKey: ['user', id] })
    client.invalidateQueries({ queryKey: ['user-sessions', id] })
  }
  client.invalidateQueries({ queryKey: ['audit'] })
}

export function useCreateUser() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (user: {
      username: string
      displayName: string
      password: string
      email: string | null
      jobTitle: string | null
      phone: string | null
      roleCodes: string[]
      mustChangePassword: boolean
    }) => api.post<UserDetail>('/api/v1/users/', user),
    onSuccess: () => invalidateUser(client),
  })
}

export function useUpdateUser() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      id: number
      displayName: string
      email: string | null
      jobTitle: string | null
      phone: string | null
    }) => api.put<void>(`/api/v1/users/${input.id}`, input),
    onSuccess: (_, input) => invalidateUser(client, input.id),
  })
}

export function useSetUserActive() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; isActive: boolean; reason: string | null }) =>
      api.put<void>(`/api/v1/users/${input.id}/active`, input),
    onSuccess: (_, input) => invalidateUser(client, input.id),
  })
}

export function useSetUserRoles() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; roleCodes: string[] }) =>
      api.put<void>(`/api/v1/users/${input.id}/roles`, { roleCodes: input.roleCodes }),
    onSuccess: (_, input) => invalidateUser(client, input.id),
  })
}

export function useSetUserPermissions() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      id: number
      overrides: Array<{ permissionCode: string; effect: 'grant' | 'deny'; reason: string | null }>
    }) => api.put<void>(`/api/v1/users/${input.id}/permissions`, { overrides: input.overrides }),
    onSuccess: (_, input) => invalidateUser(client, input.id),
  })
}

export function useResetPassword() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; newPassword: string }) =>
      api.post<void>(`/api/v1/users/${input.id}/password`, { newPassword: input.newPassword }),
    onSuccess: (_, input) => invalidateUser(client, input.id),
  })
}

export function useUnlockUser() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<void>(`/api/v1/users/${id}/unlock`, {}),
    onSuccess: (_, id) => invalidateUser(client, id),
  })
}

export function useRevokeUserSessions() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      api.post<{ revoked: number }>(`/api/v1/users/${id}/revoke-sessions`, {}),
    onSuccess: (_, id) => invalidateUser(client, id),
  })
}

export function useResetTwoStep() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<void>(`/api/v1/users/${id}/two-step/reset`, {}),
    onSuccess: (_, id) => invalidateUser(client, id),
  })
}

// ---------------------------------------------------------------- roles

export function useRoles() {
  return useQuery({
    queryKey: ['roles'],
    queryFn: ({ signal }) => api.get<RoleDetail[]>('/api/v1/roles/', undefined, signal),
    staleTime: 60_000,
  })
}

export function useRole(id: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: ['role', computed(() => toValue(id))],
    queryFn: ({ signal }) =>
      api.get<RoleDetail>(`/api/v1/roles/${toValue(id)}`, undefined, signal),
    enabled: computed(() => toValue(id) !== null),
  })
}

export function useRoleMembers(id: MaybeRefOrGetter<number | null>) {
  return useQuery({
    queryKey: ['role-members', computed(() => toValue(id))],
    queryFn: ({ signal }) =>
      api.get<UserSummary[]>(`/api/v1/roles/${toValue(id)}/members`, undefined, signal),
    enabled: computed(() => toValue(id) !== null),
  })
}

export function usePermissionCatalogue() {
  return useQuery({
    queryKey: ['permissions'],
    queryFn: ({ signal }) =>
      api.get<PermissionDefinition[]>('/api/v1/permissions', undefined, signal),
    // The catalogue only changes with a migration, so it is effectively static within a session.
    staleTime: Infinity,
  })
}

function invalidateRoles(client: ReturnType<typeof useQueryClient>, id?: number) {
  client.invalidateQueries({ queryKey: ['roles'] })
  client.invalidateQueries({ queryKey: ['users'] })
  client.invalidateQueries({ queryKey: ['audit'] })
  if (id !== undefined) {
    client.invalidateQueries({ queryKey: ['role', id] })
    client.invalidateQueries({ queryKey: ['role-members', id] })
  }
}

export function useCreateRole() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (role: {
      code: string
      displayName: string
      description: string
      permissionCodes: string[]
    }) => api.post<RoleDetail>('/api/v1/roles/', role),
    onSuccess: () => invalidateRoles(client),
  })
}

export function useUpdateRole() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; displayName: string; description: string }) =>
      api.put<void>(`/api/v1/roles/${input.id}`, input),
    onSuccess: (_, input) => invalidateRoles(client, input.id),
  })
}

export function useSetRoleTwoStep() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; required: boolean }) =>
      api.put<void>(`/api/v1/roles/${input.id}/two-step`, { required: input.required }),
    onSuccess: (_, input) => {
      invalidateRoles(client, input.id)
      // It can apply to the person who just changed it.
      client.invalidateQueries({ queryKey: ['auth', 'me'] })
    },
  })
}

export function useSetRolePermissions() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: number; permissionCodes: string[] }) =>
      api.put<void>(`/api/v1/roles/${input.id}/permissions`, {
        permissionCodes: input.permissionCodes,
      }),
    onSuccess: (_, input) => {
      invalidateRoles(client, input.id)
      // A role's permissions changing can change the signed-in user's own set.
      client.invalidateQueries({ queryKey: ['auth', 'me'] })
    },
  })
}

export function useDeleteRole() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/api/v1/roles/${id}`),
    onSuccess: () => invalidateRoles(client),
  })
}

// ---------------------------------------------------------------- audit

export function useAuditLog(filters: MaybeRefOrGetter<AuditFilters>) {
  return useQuery({
    queryKey: ['audit', computed(() => toValue(filters))],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => api.get<AuditPage>('/api/v1/audit/', { ...toValue(filters) }, signal),
    staleTime: 10_000,
  })
}

/** What the last walk of the audit chain found (ADR-028). */
export interface AuditIntegrity {
  status: 'intact' | 'broken' | 'unavailable' | 'unchecked'
  checkedAt: string | null
  sealed: number
  /** Entries older than a minute with no seal yet. */
  unsealed: number
  /** Seals made under a key this server does not hold. */
  unverifiable: number
  firstBrokenSeq: number | null
  problem: string | null
}

/** The SIEM export: where the trail goes, how far it has gone, whether sending fails. */
export interface AuditExport {
  enabled: boolean
  target: string
  sentThrough: number
  sealedThrough: number
  lastSuccessAt: string | null
  failingSince: string | null
  lastError: string | null
  alertAfterMinutes: number
}

export function useAuditIntegrity() {
  return useQuery({
    queryKey: ['audit-integrity'],
    queryFn: ({ signal }) => api.get<AuditIntegrity>('/api/v1/audit/integrity', undefined, signal),
    staleTime: 60_000,
  })
}

/** Walks the whole chain now. */
export function useVerifyAuditIntegrity() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<AuditIntegrity>('/api/v1/audit/integrity/verify', {}),
    onSuccess: (result) => client.setQueryData(['audit-integrity'], result),
  })
}

export function useAuditExport(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['audit-export'],
    queryFn: ({ signal }) => api.get<AuditExport>('/api/v1/audit/export', undefined, signal),
    enabled: computed(() => toValue(enabled)),
    staleTime: 15_000,
  })
}

/** Sends the trail to the SIEM again from an entry on. Administrators only. */
export function useResendAuditTrail() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (fromSeq: number) =>
      api.post<{ fromSeq: number }>('/api/v1/audit/export/resend', { fromSeq }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['audit-export'] })
      client.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

/** A notice to the administrators, sent or waiting (ADR-029). */
export interface SecurityNotice {
  id: number
  kind: string
  subject: string
  body: string
  raisedAt: string
  sentAt: string | null
  recipients: number
  /** Why it has not reached anybody, while it has not. */
  lastError: string | null
}

export interface BackupRun {
  id: number
  status: 'running' | 'ok' | 'failed'
  startedAt: string
  finishedAt: string | null
  file: string | null
  sizeBytes: number | null
  sha256: string | null
  error: string | null
}

export interface Backups {
  runs: BackupRun[]
  lastSuccessAt: string | null
  overdue: boolean
  overdueAfterHours: number
}

export function useSecurityNotices() {
  return useQuery({
    queryKey: ['security-notices'],
    queryFn: ({ signal }) => api.get<SecurityNotice[]>('/api/v1/security/notices', undefined, signal),
    staleTime: 30_000,
  })
}

export function useBackups() {
  return useQuery({
    queryKey: ['backups'],
    queryFn: ({ signal }) => api.get<Backups>('/api/v1/security/backups', undefined, signal),
    staleTime: 60_000,
  })
}

/** The sign-in policy (ADR-030). */
export interface SignInPolicy {
  sessionHours: number
  /** 0: no idle sign-out. */
  idleMinutes: number
  /** 0: "remember me" is not offered. */
  rememberDays: number
  lockoutAttempts: number
  lockoutFirstMinutes: number
  lockoutLongestMinutes: number
  passwordMinLength: number
  /** 0: passwords never expire. */
  passwordMaxAgeDays: number
  /** 0: earlier passwords are not refused. */
  passwordHistory: number
}

export function useSignInPolicy() {
  return useQuery({
    queryKey: ['sign-in-policy'],
    queryFn: ({ signal }) => api.get<SignInPolicy>('/api/v1/security/policy', undefined, signal),
    staleTime: 60_000,
  })
}

export function useUpdateSignInPolicy() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (policy: SignInPolicy) => api.put<SignInPolicy>('/api/v1/security/policy', policy),
    onSuccess: (policy) => {
      client.setQueryData(['sign-in-policy'], policy)
      client.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export function useAuditActions() {
  return useQuery({
    queryKey: ['audit-actions'],
    queryFn: ({ signal }) => api.get<string[]>('/api/v1/audit/actions', undefined, signal),
    staleTime: 5 * 60_000,
  })
}
