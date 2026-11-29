<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import AuditIntegrityBanner from '@/features/admin/audit/AuditIntegrityBanner.vue'
import SignInPolicyCard from './SignInPolicyCard.vue'
import { useAuditExport, useBackups, useResendAuditTrail, useSecurityNotices } from '@/api/admin'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { formatBytes, formatDateTime, formatFull, formatRelative } from '@/lib/format'

/**
 * How the system watches itself (ADR-028, ADR-029).
 *
 * Read by anyone who reads the audit log - an auditor sees what the administrators were told and
 * whether the backups ran - and changed only where it must be: sending the audit trail to the SIEM
 * again is an administrator's.
 *
 * Every section says plainly what is off. A deployment with no SIEM configured, no backup yet, or
 * notices nobody could receive is a state to see, not one to infer from an empty box.
 */
const { can } = useAuth()
const admin = computed(() => can(Permission.SystemAdmin))

const exporting = useAuditExport()
const backups = useBackups()
const notices = useSecurityNotices()
const resend = useResendAuditTrail()

const fromSeq = ref<number | null>(null)
const resent = ref<number | null>(null)

const backlog = computed(() => {
  const state = exporting.data.value
  return state ? Math.max(0, state.sealedThrough - state.sentThrough) : 0
})

const lastBackup = computed(() => backups.data.value?.runs.find((r) => r.status === 'ok') ?? null)

async function sendAgain() {
  if (!fromSeq.value || fromSeq.value < 1) return
  const result = await resend.mutateAsync(fromSeq.value)
  resent.value = result.fromSeq
  fromSeq.value = null
}

const kindLabel: Record<string, string> = {
  sign_in_failures: 'Failed sign-ins',
  account_locked: 'Account locked',
  audit_chain_broken: 'Audit trail altered',
  audit_export_down: 'SIEM unreachable',
  backup_failed: 'Backup failed',
  backup_overdue: 'Backup overdue',
  client_secret_expiring: 'Secret expiring',
}

const inputClass =
  'w-32 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-1.5 text-sm tabular'
</script>

<template>
  <div class="flex flex-col gap-5">
    <header>
      <h2 class="text-lg font-semibold tracking-tight">Security</h2>
      <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
        The audit trail and where it goes, the backups, and what the administrators were told.
      </p>
    </header>

    <AuditIntegrityBanner />

    <SignInPolicyCard :can-change="admin" />

    <div class="grid gap-5 lg:grid-cols-2">
      <Card title="The audit trail in the SIEM" subtitle="MCI red line 2-4 row 1">
        <AsyncBoundary
          :is-loading="exporting.isPending.value"
          :is-error="exporting.isError.value"
          :error="exporting.error.value"
          min-height="6rem"
          @retry="exporting.refetch()"
        >
          <template v-if="exporting.data.value">
            <p v-if="!exporting.data.value.enabled" class="text-sm text-[var(--c-text-secondary)]">
              <span class="font-medium text-[var(--c-text)]">Off.</span>
              No collector is configured, so the trail is kept here and written to the server's log, and
              sent nowhere else. Its address goes in the server's configuration (SQM_SYSLOG_HOST).
            </p>

            <dl v-else class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt class="text-[var(--c-text-muted)]">Sent to</dt>
              <dd class="font-mono text-xs">{{ exporting.data.value.target }}</dd>

              <dt class="text-[var(--c-text-muted)]">State</dt>
              <dd>
                <span
                  v-if="exporting.data.value.failingSince"
                  class="font-medium text-[var(--c-danger-text)]"
                  role="alert"
                >
                  Failing since {{ formatDateTime(exporting.data.value.failingSince) }}
                </span>
                <span v-else>Delivering</span>
              </dd>

              <template v-if="exporting.data.value.lastError">
                <dt class="text-[var(--c-text-muted)]">Last error</dt>
                <dd class="break-words text-xs">{{ exporting.data.value.lastError }}</dd>
              </template>

              <dt class="text-[var(--c-text-muted)]">Delivered</dt>
              <dd class="tabular">
                up to entry {{ formatFull(exporting.data.value.sentThrough) }} of
                {{ formatFull(exporting.data.value.sealedThrough) }}
                <span v-if="backlog > 0" class="text-[var(--c-text-muted)]">
                  ({{ formatFull(backlog) }} waiting)
                </span>
              </dd>

              <dt class="text-[var(--c-text-muted)]">Last delivery</dt>
              <dd>{{ exporting.data.value.lastSuccessAt ? formatRelative(exporting.data.value.lastSuccessAt) : 'none yet' }}</dd>
            </dl>

            <form
              v-if="admin && exporting.data.value.enabled"
              class="mt-4 flex flex-wrap items-end gap-2 border-t pt-3"
              data-testid="resend-form"
              @submit.prevent="sendAgain"
            >
              <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
                Send again from entry
                <input v-model.number="fromSeq" type="number" min="1" :class="inputClass" />
              </label>
              <Button type="submit" size="sm" :pending="resend.isPending.value" :disabled="!fromSeq">
                Send again
              </Button>
              <p class="basis-full text-xs text-[var(--c-text-muted)]">
                For a collector that lost what it had. Every entry from this one on is sent again; the
                collector can drop repeats by their sequence number. Recorded in the audit log.
              </p>
              <p v-if="resent" class="basis-full text-xs" role="status">
                Sending again from entry {{ formatFull(resent) }}.
              </p>
            </form>
          </template>
        </AsyncBoundary>
      </Card>

      <Card title="Backups" subtitle="The operational database, daily">
        <AsyncBoundary
          :is-loading="backups.isPending.value"
          :is-error="backups.isError.value"
          :error="backups.error.value"
          min-height="6rem"
          @retry="backups.refetch()"
        >
          <template v-if="backups.data.value">
            <p
              v-if="backups.data.value.overdue"
              class="mb-3 rounded-[var(--radius-md)] border px-3 py-2 text-sm"
              :style="{
                borderColor: 'var(--c-danger)',
                backgroundColor: 'var(--c-danger-subtle)',
                color: 'var(--c-danger-text)',
              }"
              role="alert"
            >
              No good backup for more than {{ backups.data.value.overdueAfterHours }} hours.
            </p>

            <p v-if="lastBackup" class="text-sm">
              Last good backup {{ formatRelative(lastBackup.finishedAt) }}:
              <span class="font-mono text-xs">{{ lastBackup.file }}</span>,
              {{ lastBackup.sizeBytes !== null ? formatBytes(lastBackup.sizeBytes) : '' }}.
            </p>
            <p v-else class="text-sm text-[var(--c-text-secondary)]">No backup has succeeded yet.</p>

            <ul v-if="backups.data.value.runs.length" class="mt-3 divide-y text-xs">
              <li
                v-for="run in backups.data.value.runs.slice(0, 8)"
                :key="run.id"
                class="flex flex-wrap items-baseline justify-between gap-2 py-1.5"
              >
                <span>{{ formatDateTime(run.startedAt) }}</span>
                <span
                  :class="run.status === 'failed' ? 'font-medium text-[var(--c-danger-text)]' : 'text-[var(--c-text-secondary)]'"
                >
                  {{ run.status === 'ok' ? 'verified' : run.status }}
                </span>
                <span v-if="run.error" class="basis-full break-words text-[var(--c-text-muted)]">{{ run.error }}</span>
              </li>
            </ul>
            <p class="mt-3 text-xs text-[var(--c-text-muted)]">
              Each is read back in full before it counts, and kept with its SHA-256. A restore needs an
              administrator's authenticator code (deploy/compose/backup/restore.sh).
            </p>
          </template>
        </AsyncBoundary>
      </Card>
    </div>

    <Card title="What the administrators were told" flush>
      <AsyncBoundary
        :is-loading="notices.isPending.value"
        :is-error="notices.isError.value"
        :error="notices.error.value"
        :is-empty="(notices.data.value?.length ?? 0) === 0"
        empty-message="Nothing yet: no condition has called for a notice."
        min-height="8rem"
        gap="none"
        @retry="notices.refetch()"
      >
        <ul class="divide-y">
          <li v-for="notice in notices.data.value ?? []" :key="notice.id" class="px-4 py-2.5 text-sm">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <span class="font-medium">{{ kindLabel[notice.kind] ?? notice.subject }}</span>
              <time class="text-xs text-[var(--c-text-muted)]" :datetime="notice.raisedAt">
                {{ formatDateTime(notice.raisedAt) }}
              </time>
            </div>
            <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ notice.body }}</p>
            <p class="mt-0.5 text-xs" :class="notice.sentAt ? 'text-[var(--c-text-muted)]' : 'text-[var(--c-warning-text)]'">
              <template v-if="notice.sentAt">
                Sent to {{ notice.recipients }} {{ notice.recipients === 1 ? 'administrator' : 'administrators' }}
                {{ formatRelative(notice.sentAt) }}.
              </template>
              <template v-else>{{ notice.lastError ?? 'Waiting to be sent.' }}</template>
            </p>
          </li>
        </ul>
      </AsyncBoundary>
    </Card>
  </div>
</template>
