import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { api } from '@/api/client'
import type { AuditExport, Backups, SecurityNotice } from '@/api/admin'

const permissions = { admin: false }
vi.mock('@/features/auth/useAuth', async (original) => ({
  ...(await original<typeof import('@/features/auth/useAuth')>()),
  useAuth: () => ({ can: (code: string) => code !== 'system.admin' || permissions.admin }),
}))

import SecurityPage from '@/features/admin/security/SecurityPage.vue'

/*
  How the system watches itself (ADR-028, ADR-029). Every section says plainly what is off; only an
  administrator sends the audit trail again.
*/

const off: AuditExport = {
  enabled: false, target: 'off', sentThrough: 0, sealedThrough: 18638,
  lastSuccessAt: null, failingSince: null, lastError: null, alertAfterMinutes: 15,
}

const failing: AuditExport = {
  enabled: true, target: 'siem.example.internal:6514 (Tls, Rfc5424)', sentThrough: 18000, sealedThrough: 18638,
  lastSuccessAt: '2026-11-27T09:00:00Z', failingSince: '2026-11-27T09:30:00Z', lastError: 'connection refused',
  alertAfterMinutes: 15,
}

const overdue: Backups = {
  runs: [
    { id: 3, status: 'failed', startedAt: '2026-11-26T23:00:00Z', finishedAt: '2026-11-26T23:00:05Z', file: null, sizeBytes: null, sha256: null, error: 'pg_dump: connection refused' },
  ],
  lastSuccessAt: null,
  overdue: true,
  overdueAfterHours: 26,
}

const notices: SecurityNotice[] = [
  { id: 2, kind: 'backup_failed', subject: 'A backup failed', body: 'The backup failed: refused.', raisedAt: '2026-11-27T00:00:00Z', sentAt: null, recipients: 0, lastError: 'Waiting: no mail server or SMS gateway is configured.' },
  { id: 1, kind: 'account_locked', subject: 'An account was locked', body: 'The account a.person was locked.', raisedAt: '2026-11-26T10:00:00Z', sentAt: '2026-11-26T10:01:00Z', recipients: 2, lastError: null },
]

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  permissions.admin = false
  vi.restoreAllMocks()
})

async function page(exportState: AuditExport, admin = false) {
  permissions.admin = admin
  vi.spyOn(api, 'get').mockImplementation(async (path: string) => {
    if (path === '/api/v1/audit/export') return exportState as never
    if (path === '/api/v1/security/backups') return overdue as never
    if (path === '/api/v1/security/notices') return notices as never
    if (path === '/api/v1/security/policy') return { sessionHours: 24, idleMinutes: 480, rememberDays: 7, lockoutAttempts: 5, lockoutFirstMinutes: 1, lockoutLongestMinutes: 15, passwordMinLength: 12, passwordMaxAgeDays: 0, passwordHistory: 0 } as never
    if (path === '/api/v1/audit/integrity') return { status: 'intact', checkedAt: null, sealed: 1, unsealed: 0, unverifiable: 0, firstBrokenSeq: null, problem: null } as never
    throw new Error(`unexpected ${path}`)
  })
  wrapper = mount(SecurityPage, {
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]] },
  })
  await flushPromises()
  return wrapper
}

describe('the security page', () => {
  it('says the SIEM export is off rather than showing an empty state', async () => {
    const w = await page(off)

    expect(w.text()).toContain('Off.')
    expect(w.text()).toContain('SQM_SYSLOG_HOST')
    expect(w.find('[data-testid="resend-form"]').exists()).toBe(false)
  })

  it('raises a failing export as an alert, with its error and what is waiting', async () => {
    const w = await page(failing)

    const alert = w.findAll('[role="alert"]').find((a) => a.text().startsWith('Failing since'))
    expect(alert).toBeDefined()
    expect(w.text()).toContain('connection refused')
    expect(w.text()).toContain('638 waiting')
  })

  it('lets only an administrator send the trail again, from the entry they name', async () => {
    expect((await page(failing, false)).find('[data-testid="resend-form"]').exists()).toBe(false)
    wrapper?.unmount()

    const w = await page(failing, true)
    const post = vi.spyOn(api, 'post').mockImplementation(async () => ({ fromSeq: 1200 }) as never)

    await w.find('input[type="number"]').setValue('1200')
    await w.find('[data-testid="resend-form"]').trigger('submit')
    await flushPromises()

    expect(post).toHaveBeenCalledWith('/api/v1/audit/export/resend', { fromSeq: 1200 })
    expect(w.text()).toContain('Sending again from entry 1,200.')
  })

  it('says a backup is overdue and why the last one failed', async () => {
    const w = await page(off)

    expect(w.text()).toContain('No good backup for more than 26 hours.')
    expect(w.text()).toContain('No backup has succeeded yet.')
    expect(w.text()).toContain('pg_dump: connection refused')
  })

  it('shows what each notice reached, or why it is still waiting', async () => {
    const w = await page(off)

    expect(w.text()).toContain('Waiting: no mail server or SMS gateway is configured.')
    expect(w.text()).toContain('Sent to 2 administrators')
  })
})
