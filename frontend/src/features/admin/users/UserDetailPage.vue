<script setup lang="ts">
import { roleDescription, roleName } from '@/i18n/service'
import { formatFull } from '@/lib/format'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import SessionList from '@/features/profile/SessionList.vue'
import UserPermissionsPanel from './UserPermissionsPanel.vue'
import {
  useResetPassword,
  useRevokeUserSessions,
  useRoles,
  useSetUserActive,
  useSetUserRoles,
  useResetTwoStep,
  useUnlockUser,
  useUser,
  useUserSessions,
} from '@/api/admin'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { ApiError } from '@/api/client'

const { t } = useI18n()

/**
 * One user: who they are, what they can do, and what has been done to their account.
 *
 * The page is arranged by question rather than by table. "What can this person do" is the large
 * left column, because it is what an access review is here to answer; "what state is the account
 * in" and "where are they signed in from" are the narrow right-hand column, because they are
 * checked rather than read.
 */
const route = useRoute()
const { user: me, can } = useAuth()

const userId = computed(() => {
  const raw = route.params['id']
  const parsed = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(parsed) ? parsed : null
})

const user = useUser(userId)
const sessions = useUserSessions(userId)
const roles = useRoles()

const setActive = useSetUserActive()
const setRoles = useSetUserRoles()
const resetPassword = useResetPassword()
const unlock = useUnlockUser()
const revokeSessions = useRevokeUserSessions()
const resetTwoStep = useResetTwoStep()

/** The confirmation before taking someone's second step away. */
const resettingTwoStep = ref(false)

async function confirmResetTwoStep() {
  const id = user.data.value?.id
  if (id === undefined) return

  await resetTwoStep.mutateAsync(id).catch(() => undefined)
  resettingTwoStep.value = false
}

const manage = computed(() => can(Permission.UserManage))
const isSelf = computed(() => me.value?.id === user.data.value?.id)

const locked = computed(() => {
  const until = user.data.value?.lockedUntil
  return until !== null && until !== undefined && new Date(until) > new Date()
})

// ------------------------------------------------------------------ roles
const editingRoles = ref(false)
const draftRoles = ref<string[]>([])

watch(editingRoles, (open) => {
  if (!open) return
  draftRoles.value = (user.data.value?.roles ?? []).map((r) => r.code)
  setRoles.reset()
})

function toggleRole(code: string) {
  draftRoles.value = draftRoles.value.includes(code)
    ? draftRoles.value.filter((c) => c !== code)
    : [...draftRoles.value, code]
}

async function saveRoles() {
  if (userId.value === null) return
  try {
    await setRoles.mutateAsync({ id: userId.value, roleCodes: draftRoles.value })
    editingRoles.value = false
  } catch {
    // Rendered below.
  }
}

// -------------------------------------------------------------- password
const resetting = ref(false)
const newPassword = ref('')

watch(resetting, (open) => {
  if (open) {
    newPassword.value = ''
    resetPassword.reset()
  }
})

async function submitReset() {
  if (userId.value === null || newPassword.value.length < 12) return
  try {
    await resetPassword.mutateAsync({ id: userId.value, newPassword: newPassword.value })
    resetting.value = false
    newPassword.value = ''
  } catch {
    // Rendered in the dialog.
  }
}

// ------------------------------------------------------------ activation
const deactivating = ref(false)
const reason = ref('')

watch(deactivating, (open) => {
  if (open) {
    reason.value = ''
    setActive.reset()
  }
})

async function submitDeactivate() {
  if (userId.value === null) return
  try {
    await setActive.mutateAsync({
      id: userId.value,
      isActive: false,
      reason: reason.value.trim() || null,
    })
    deactivating.value = false
  } catch {
    // Rendered in the dialog.
  }
}

function reactivate() {
  if (userId.value === null) return
  setActive.mutate({ id: userId.value, isActive: true, reason: null })
}

/** Turns any mutation failure into one line a person can act on. */
function message(error: unknown): string | null {
  if (!error) return null
  if (error instanceof ApiError) {
    return error.problem?.detail ?? error.problem?.title ?? t('screens.roles.serverResponded', { v0: error.status })
  }
  return t('dashboard.errors.unreachable')
}

const activationError = computed(() => message(setActive.error.value))
const roleError = computed(() => message(setRoles.error.value))
const resetError = computed(() => message(resetPassword.error.value))
</script>

<template>
  <div class="flex flex-col gap-5">
    <nav class="text-xs text-[var(--c-text-muted)]">
      <RouterLink to="/settings/users" class="hover:text-[var(--c-text)] hover:underline">
        {{ t('settings.sections.users') }}
      </RouterLink>
      <span aria-hidden="true"> / </span>
      <span>{{ user.data.value?.displayName ?? '…' }}</span>
    </nav>

    <AsyncBoundary
      :is-loading="user.isPending.value"
      :is-error="user.isError.value"
      :error="user.error.value"
      min-height="20rem"
      @retry="user.refetch()"
    >
      <template v-if="user.data.value">
        <header class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <h2 class="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
              <bdi>{{ user.data.value.displayName }}</bdi>
              <span
                v-if="!user.data.value.isActive"
                class="rounded-full px-2 py-0.5 text-xs font-medium"
                :style="{ backgroundColor: 'var(--c-surface-sunken)', color: 'var(--c-text-muted)' }"
              >
                {{ t('screens.users.deactivated') }}
              </span>
              <span
                v-else-if="locked"
                class="rounded-full px-2 py-0.5 text-xs font-medium"
                :style="{ backgroundColor: 'var(--c-warning-subtle)', color: 'var(--c-warning-text)' }"
              >
                {{ t('screens.users.locked') }}
              </span>
            </h2>
            <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
              <bdi>{{ user.data.value.username }}</bdi>
              <template v-if="user.data.value.jobTitle"> · <bdi>{{ user.data.value.jobTitle }}</bdi></template>
              <template v-if="user.data.value.email"> · <bdi>{{ user.data.value.email }}</bdi></template>
              <span class="text-[var(--c-text-muted)]">
                <I18nT keypath="screens.users.providerAccount" scope="global">
                  <template #provider><bdi>{{ user.data.value.provider }}</bdi></template>
                </I18nT>
              </span>
            </p>
          </div>

          <div v-if="manage" class="flex flex-wrap items-center gap-2">
            <Button
              v-if="locked"
              size="sm"
              :pending="unlock.isPending.value"
              @click="unlock.mutate(user.data.value.id)"
            >
              {{ t('screens.users.unlock') }}
            </Button>
            <Button size="sm" @click="resetting = true">{{ t('screens.users.resetPassword') }}</Button>
            <Button
              v-if="user.data.value.activeSessions > 0"
              size="sm"
              :pending="revokeSessions.isPending.value"
              @click="revokeSessions.mutate(user.data.value.id)"
            >
              {{ t('screens.users.signOutEverywhere') }}
            </Button>
            <!--
              Not on yourself, here or in the API: turning it off for yourself takes a code, and
              this takes none.
            -->
            <Button
              v-if="user.data.value.twoStepEnabledAt && !isSelf"
              size="sm"
              @click="resettingTwoStep = true"
            >
              {{ t('screens.users.resetTwoStepSignIn') }}
            </Button>

            <!--
              Self-deactivation is refused by the API with a 409, and hidden here for the same
              reason: it signs you out in the same transaction, and if you were the last
              administrator nobody can undo it.
            -->
            <Button
              v-if="user.data.value.isActive && !isSelf"
              size="sm"
              variant="danger"
              @click="deactivating = true"
            >
              {{ t('screens.users.deactivate') }}
            </Button>
            <Button
              v-else-if="!user.data.value.isActive"
              size="sm"
              variant="primary"
              :pending="setActive.isPending.value"
              @click="reactivate"
            >
              {{ t('screens.users.reactivate') }}
            </Button>
          </div>
        </header>

        <p
          v-if="activationError"
          class="rounded-[var(--radius-md)] border px-3 py-2 text-sm"
          :style="{
            borderColor: 'var(--c-danger)',
            backgroundColor: 'var(--c-danger-subtle)',
            color: 'var(--c-danger-text)',
          }"
          role="alert"
        >
          {{ activationError }}
        </p>

        <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div class="flex flex-col gap-5">
            <Card :title="t('settings.sections.roles')" :subtitle="t('screens.users.assigned', { v0: formatFull(user.data.value.roles.length) })">
              <template v-if="manage" #actions>
                <Button size="sm" @click="editingRoles = true">{{ t('screens.users.editRoles') }}</Button>
              </template>

              <div v-if="user.data.value.roles.length" class="flex flex-wrap gap-2">
                <RouterLink
                  v-for="role in user.data.value.roles"
                  :key="role.id"
                  :to="`/settings/roles/${role.id}`"
                  class="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-[var(--c-surface-hover)]"
                >
                  <bdi>{{ roleName(role) }}</bdi>
                </RouterLink>
              </div>
              <p v-else class="text-sm text-[var(--c-warning-text)]">
                {{ t('screens.users.noRoleAssignedThisAccountCanSign') }}
              </p>
            </Card>

            <UserPermissionsPanel :user="user.data.value" :editable="manage" />
          </div>

          <div class="flex flex-col gap-5">
            <Card :title="t('screens.users.account2')">
              <dl class="flex flex-col gap-2.5 text-sm">
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.lastSignIn') }}</dt>
                  <dd class="tabular text-end">
                    <DateText v-if="user.data.value.lastLoginAt" :value="user.data.value.lastLoginAt" as="relative" />
                    <span v-else class="text-[var(--c-text-muted)]">{{ t('time.never') }}</span>
                  </dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.from') }}</dt>
                  <dd class="tabular text-end">{{ user.data.value.lastLoginIp ?? '—' }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.failedAttempts') }}</dt>
                  <dd class="tabular text-end">
                    {{ formatFull(user.data.value.failedLoginCount) }}
                    <span v-if="locked" class="text-[var(--c-warning-text)]">
                       · <I18nT keypath="screens.users.lockUntil" scope="global">
                        <template #when><DateText :value="user.data.value.lockedUntil" as="relative" /></template>
                      </I18nT>
                    </span>
                  </dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.passwordSet') }}</dt>
                  <dd class="tabular text-end">
                    <DateText v-if="user.data.value.passwordUpdatedAt" :value="user.data.value.passwordUpdatedAt" as="relative" />
                    <span v-else class="text-[var(--c-text-muted)]">—</span>
                  </dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('auth.secondStep.heading') }}</dt>
                  <dd class="tabular text-end">
                    <span v-if="user.data.value.twoStepEnabledAt">
                      <I18nT keypath="screens.users.onSince" scope="global">
                        <template #when><DateText :value="user.data.value.twoStepEnabledAt" as="relative" /></template>
                      </I18nT>
                    </span>
                    <span v-else class="text-[var(--c-text-muted)]">{{ t('screens.users.off') }}</span>
                  </dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.canRecoverBy') }}</dt>
                  <dd class="text-end">
                    <template v-if="user.data.value.emailVerifiedAt || user.data.value.phoneVerifiedAt">
                      {{
                        [
                          user.data.value.emailVerifiedAt ? t('screens.users.email') : null,
                          user.data.value.phoneVerifiedAt ? t('screens.users.phone') : null,
                        ]
                          .filter(Boolean)
                          .join(', ')
                      }}
                    </template>
                    <span v-else class="text-[var(--c-text-muted)]">{{ t('screens.users.administratorOnly') }}</span>
                  </dd>
                </div>
                <div v-if="user.data.value.mustChangePassword" class="flex justify-between gap-3">
                  <dt class="text-[var(--c-text-muted)]">{{ t('screens.users.pending') }}</dt>
                  <dd class="text-end text-[var(--c-warning-text)]">{{ t('screens.users.mustChangePassword') }}</dd>
                </div>

                <div class="mt-1 border-t pt-2.5 text-xs text-[var(--c-text-muted)]">
                  <p>
                    <I18nT :keypath="user.data.value.createdBy ? 'screens.users.createdBy' : 'screens.users.createdAt'" scope="global">
                      <template #when><DateText :value="user.data.value.createdAt" as="datetime" /></template>
                      <template #actor><bdi>{{ user.data.value.createdBy }}</bdi></template>
                    </I18nT>
                  </p>
                  <p class="mt-0.5">
                    <I18nT :keypath="user.data.value.updatedBy ? 'screens.users.updatedBy' : 'screens.users.updatedAt'" scope="global">
                      <template #when><DateText :value="user.data.value.updatedAt" as="datetime" /></template>
                      <template #actor><bdi>{{ user.data.value.updatedBy }}</bdi></template>
                    </I18nT>
                  </p>
                  <!--
                    Kept on screen rather than only in the audit log. "Why is this account off?"
                    is asked far more often than anyone opens the log to find out.
                  -->
                  <p v-if="user.data.value.deactivatedAt" class="mt-1.5 text-[var(--c-text-secondary)]">
                    <I18nT :keypath="user.data.value.deactivatedBy ? 'screens.users.deactivatedBy' : 'screens.users.deactivatedAt'" scope="global">
                      <template #when><DateText :value="user.data.value.deactivatedAt" as="datetime" /></template>
                      <template #actor><bdi>{{ user.data.value.deactivatedBy }}</bdi></template>
                    </I18nT>
                    <template v-if="user.data.value.deactivationReason"> — <bdi>&ldquo;{{ user.data.value.deactivationReason }}&rdquo;</bdi></template>
                  </p>
                </div>
              </dl>
            </Card>

            <Card
              :title="t('screens.users.signedInDevices')"
              :subtitle="t('screens.users.active', { v0: formatFull(user.data.value.activeSessions) })"
              flush
            >
              <SessionList :query="sessions" readonly />
            </Card>
          </div>
        </div>
      </template>
    </AsyncBoundary>

    <!-- --------------------------------------------------------- dialogs -->
    <Modal
      :open="resettingTwoStep"
      :title="t('screens.users.resetTwoStepSignIn')"
      size="sm"
      :description="t('screens.users.forSomeoneWhoHasLostTheirAuthenticator')"
      :busy="resetTwoStep.isPending.value"
      @close="resettingTwoStep = false"
    >
      <template #actions>
        <Button variant="ghost" :disabled="resetTwoStep.isPending.value" @click="resettingTwoStep = false">
          {{ t('actions.cancel') }}
        </Button>
        <Button variant="danger" :pending="resetTwoStep.isPending.value" @click="confirmResetTwoStep">
          {{ t('screens.users.reset') }}
        </Button>
      </template>
    </Modal>

    <Modal
      :open="editingRoles"
      :title="t('settings.sections.roles')"
      :description="t('screens.users.aUserReceivesTheUnionOfEvery')"
      :busy="setRoles.isPending.value"
      @close="editingRoles = false"
    >
      <div class="flex flex-col gap-1.5">
        <label
          v-for="(role, index) in roles.data.value ?? []"
          :key="role.code"
          class="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border px-2.5 py-2 hover:bg-[var(--c-surface-hover)]"
          :style="
            draftRoles.includes(role.code)
              ? { borderColor: 'var(--c-accent)', backgroundColor: 'var(--c-accent-subtle)' }
              : undefined
          "
        >
          <input
            type="checkbox"
            class="mt-0.5"
            :autofocus="index === 0 || undefined"
            :checked="draftRoles.includes(role.code)"
            @change="toggleRole(role.code)"
          />
          <span class="min-w-0">
            <span class="block text-sm font-medium"><bdi>{{ roleName(role) }}</bdi></span>
            <span class="block text-xs text-[var(--c-text-muted)]">
              <bdi>{{ roleDescription(role) }}</bdi>
            </span>
          </span>
        </label>
      </div>

      <p
        v-if="roleError"
        class="mt-3 rounded-[var(--radius-md)] border px-2.5 py-2 text-xs"
        :style="{
          borderColor: 'var(--c-danger)',
          backgroundColor: 'var(--c-danger-subtle)',
          color: 'var(--c-danger-text)',
        }"
        role="alert"
      >
        {{ roleError }}
      </p>

      <template #actions>
        <Button variant="ghost" :disabled="setRoles.isPending.value" @click="editingRoles = false">{{ t('actions.cancel') }}</Button>
        <Button variant="primary" :pending="setRoles.isPending.value" @click="saveRoles">
          {{ t('screens.users.saveRoles') }}
        </Button>
      </template>
    </Modal>

    <Modal
      :open="resetting"
      :title="t('screens.users.resetPassword')"
      :description="t('screens.users.signsThisUserOutEverywhereAndRequires')"
      size="sm"
      :busy="resetPassword.isPending.value"
      @close="resetting = false"
      @submit="submitReset"
    >
      <TextField
        v-model="newPassword"
        :label="t('auth.recover.newPassword')"
        type="password"
        autofocus
        autocomplete="new-password"
        required
        :hint="t('screens.users.atLeast12CharactersGiveItTo')"
        :error="resetError"
      />

      <template #actions>
        <Button variant="ghost" :disabled="resetPassword.isPending.value" @click="resetting = false">{{ t('actions.cancel') }}</Button>
        <Button
          type="submit"
          variant="primary"
          :pending="resetPassword.isPending.value"
          :disabled="newPassword.length < 12"
        >
          {{ t('screens.users.resetPassword') }}
        </Button>
      </template>
    </Modal>

    <Modal
      :open="deactivating"
      :title="t('screens.users.deactivate2', { v0: user.data.value?.displayName ?? '' })"
      :description="t('screens.users.theyAreSignedOutImmediatelyAndCannot')"
      size="sm"
      :busy="setActive.isPending.value"
      @close="deactivating = false"
    >
      <!-- Focus starts on the reason. Enter deliberately does not deactivate: the dialog has no
           submit listener, so a destructive action needs its button. -->
      <TextField
        v-model="reason"
        :label="t('dashboard.cards.risk.list.column.reason')"
        :optional-note="t('phrases.auditPageNote')"
        :placeholder="t('screens.users.leftTheCompany')"
        autofocus
      />

      <template #actions>
        <Button variant="ghost" :disabled="setActive.isPending.value" @click="deactivating = false">{{ t('actions.cancel') }}</Button>
        <Button variant="danger" :pending="setActive.isPending.value" @click="submitDeactivate">
          {{ t('screens.users.deactivate') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>
