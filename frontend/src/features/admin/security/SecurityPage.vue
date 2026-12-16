<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import StoredText from '@/i18n/StoredText.vue'
import DateText from '@/design-system/DateText.vue'
import AuditIntegrityBanner from '@/features/admin/audit/AuditIntegrityBanner.vue'
import SignInPolicyCard from './SignInPolicyCard.vue'
import { useAuditExport, useBackups, useResendAuditTrail, useSecurityNotices } from '@/api/admin'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { formatBytes, formatFull } from '@/lib/format'

const { t } = useI18n()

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
  get sign_in_failures() { return t('screens.security.failedSignIns') },
  get account_locked() { return t('screens.security.accountLocked') },
  get audit_chain_broken() { return t('screens.security.auditTrailAltered') },
  get audit_export_down() { return t('screens.security.siemUnreachable') },
  get backup_failed() { return t('screens.security.backupFailed') },
  get backup_overdue() { return t('screens.security.backupOverdue') },
  get client_secret_expiring() { return t('screens.security.secretExpiring') },
}

const inputClass =
  'w-32 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-1.5 text-sm tabular'
</script>

<template>
  <div class="flex flex-col gap-5">
    <header>
      <h2 class="text-lg font-semibold tracking-tight">{{ t('settings.sections.security') }}</h2>
      <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.security.theAuditTrailAndWhereItGoes') }}
      </p>
    </header>

    <AuditIntegrityBanner />

    <SignInPolicyCard :can-change="admin" />

    <div class="grid gap-5 lg:grid-cols-2">
      <Card :title="t('screens.security.theAuditTrailInTheSIEM')" :subtitle="t('screens.security.mciRedLine24Row1')">
        <AsyncBoundary
          :is-loading="exporting.isPending.value"
          :is-error="exporting.isError.value"
          :error="exporting.error.value"
          min-height="6rem"
          @retry="exporting.refetch()"
        >
          <template v-if="exporting.data.value">
            <p v-if="!exporting.data.value.enabled" class="text-sm text-[var(--c-text-secondary)]">
              <span class="font-medium text-[var(--c-text)]">{{ t('screens.security.off') }}</span>
              {{ t('screens.security.noCollectorIsConfiguredSoTheTrail') }}
            </p>

            <dl v-else class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt class="text-[var(--c-text-muted)]">{{ t('screens.security.sentTo') }}</dt>
              <dd class="font-mono text-xs">{{ exporting.data.value.target }}</dd>

              <dt class="text-[var(--c-text-muted)]">{{ t('screens.security.state') }}</dt>
              <dd>
                <span
                  v-if="exporting.data.value.failingSince"
                  class="font-medium text-[var(--c-danger-text)]"
                  role="alert"
                >
                  <I18nT keypath="screens.security.failureTime" scope="global">
                    <template #when><DateText :value="exporting.data.value.failingSince" as="datetime" /></template>
                  </I18nT>
                </span>
                <span v-else>{{ t('screens.security.delivering') }}</span>
              </dd>

              <template v-if="exporting.data.value.lastError">
                <dt class="text-[var(--c-text-muted)]">{{ t('screens.security.lastError') }}</dt>
                <dd class="break-words text-xs">{{ exporting.data.value.lastError }}</dd>
              </template>

              <dt class="text-[var(--c-text-muted)]">{{ t('screens.security.delivered') }}</dt>
              <dd class="tabular">
                {{ t('screens.security.deliveredEntries', { sent: formatFull(exporting.data.value.sentThrough), total: formatFull(exporting.data.value.sealedThrough) }) }}
                <span v-if="backlog > 0" class="text-[var(--c-text-muted)]">
                  {{ t('screens.security.waitingCount', { n: formatFull(backlog) }) }}
                </span>
              </dd>

              <dt class="text-[var(--c-text-muted)]">{{ t('screens.security.lastDelivery') }}</dt>
              <dd><DateText :value="exporting.data.value.lastSuccessAt" as="relative" :empty="t('screens.security.noneYet')" /></dd>
            </dl>

            <form
              v-if="admin && exporting.data.value.enabled"
              class="mt-4 flex flex-wrap items-end gap-2 border-t pt-3"
              data-testid="resend-form"
              @submit.prevent="sendAgain"
            >
              <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
                {{ t('screens.security.sendAgainFromEntry') }}
                <input v-model.number="fromSeq" type="number" min="1" :class="inputClass" />
              </label>
              <Button type="submit" size="sm" :pending="resend.isPending.value" :disabled="!fromSeq">
                {{ t('screens.security.sendAgain') }}
              </Button>
              <p class="basis-full text-xs text-[var(--c-text-muted)]">
                {{ t('screens.security.forACollectorThatLostWhatIt') }}
              </p>
              <p v-if="resent" class="basis-full text-xs" role="status">
                {{ t('screens.security.resendAt', { entry: formatFull(resent) }) }}
              </p>
            </form>
          </template>
        </AsyncBoundary>
      </Card>

      <Card :title="t('screens.security.backups')" :subtitle="t('screens.security.theOperationalDatabaseDaily')">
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
              {{ t('screens.security.backupLate', { hours: formatFull(backups.data.value.overdueAfterHours) }, backups.data.value.overdueAfterHours) }}
            </p>

            <p v-if="lastBackup" class="text-sm">
              <I18nT :keypath="lastBackup.sizeBytes === null ? 'screens.security.backupFile' : 'screens.security.backupFileSize'" scope="global">
                <template #when><DateText :value="lastBackup.finishedAt" as="relative" /></template>
                <template #file><bdi class="font-mono text-xs">{{ lastBackup.file }}</bdi></template>
                <template #size>{{ lastBackup.sizeBytes !== null ? formatBytes(lastBackup.sizeBytes) : '' }}</template>
              </I18nT>
            </p>
            <p v-else class="text-sm text-[var(--c-text-secondary)]">{{ t('screens.security.noBackupHasSucceededYet') }}</p>

            <ul v-if="backups.data.value.runs.length" class="mt-3 divide-y text-xs">
              <li
                v-for="run in backups.data.value.runs.slice(0, 8)"
                :key="run.id"
                class="flex flex-wrap items-baseline justify-between gap-2 py-1.5"
              >
                <span><DateText :value="run.startedAt" as="datetime" /></span>
                <span
                  :class="run.status === 'failed' ? 'font-medium text-[var(--c-danger-text)]' : 'text-[var(--c-text-secondary)]'"
                >
                  {{ run.status === 'ok' ? t('screens.security.verified') : run.status === 'failed' ? t('screens.security.failed') : run.status === 'running' ? t('screens.security.running') : run.status }}
                </span>
                <span v-if="run.error" class="basis-full break-words text-[var(--c-text-muted)]">{{ run.error }}</span>
              </li>
            </ul>
            <p class="mt-3 text-xs text-[var(--c-text-muted)]">
              {{ t('screens.security.eachIsReadBackInFullBefore') }}
            </p>
          </template>
        </AsyncBoundary>
      </Card>
    </div>

    <Card :title="t('screens.security.whatTheAdministratorsWereTold')" flush>
      <AsyncBoundary
        :is-loading="notices.isPending.value"
        :is-error="notices.isError.value"
        :error="notices.error.value"
        :is-empty="(notices.data.value?.length ?? 0) === 0"
        :empty-message="t('screens.security.nothingYetNoConditionHasCalledFor')"
        min-height="8rem"
        gap="none"
        @retry="notices.refetch()"
      >
        <ul class="divide-y">
          <li v-for="notice in notices.data.value ?? []" :key="notice.id" class="px-4 py-2.5 text-sm">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <span class="font-medium">{{ kindLabel[notice.kind] ?? notice.subject }}</span>
              <DateText :value="notice.raisedAt" as="datetime" class="text-xs text-[var(--c-text-muted)]" />
            </div>
            <p class="mt-0.5 text-[var(--c-text-secondary)]"><StoredText source="notice" :text="notice.body" /></p>
            <p class="mt-0.5 text-xs" :class="notice.sentAt ? 'text-[var(--c-text-muted)]' : 'text-[var(--c-warning-text)]'">
              <template v-if="notice.sentAt">
                <I18nT keypath="screens.security.noticeSent" scope="global" :plural="notice.recipients">
                  <template #n>{{ formatFull(notice.recipients) }}</template>
                  <template #when><DateText :value="notice.sentAt" as="relative" /></template>
                </I18nT>
              </template>
              <template v-else>{{ notice.lastError ?? t('screens.security.waitingToBeSent') }}</template>
            </p>
          </li>
        </ul>
      </AsyncBoundary>
    </Card>
  </div>
</template>
