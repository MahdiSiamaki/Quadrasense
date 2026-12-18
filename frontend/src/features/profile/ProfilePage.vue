<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import TextField from '@/design-system/TextField.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import ChangePasswordForm from '@/features/auth/ChangePasswordForm.vue'
import ContactVerifyDialog from './ContactVerifyDialog.vue'
import SessionList from './SessionList.vue'
import TwoStepCard from './TwoStepCard.vue'
import { useAuth } from '@/features/auth/useAuth'
import {
  useMySessions,
  useRevokeMyOtherSessions,
  useRevokeMySession,
  useSignInOptions,
  useUpdateProfile,
  type ContactRouteName,
} from '@/api/auth'
import { ApiError } from '@/api/client'
import { formatFull, formatDateTimeBoth } from '@/lib/format'

const { t } = useI18n()

/**
 * A user's own account.
 *
 * Three panels in the order they matter: who you are and what you may change, the security facts
 * you can act on, and your password.
 *
 * What is NOT editable here is as deliberate as what is. Username, roles and permissions are
 * absent because a person changing their own access is the definition of privilege escalation -
 * and the API enforces that independently: the profile endpoint accepts four fields and has no
 * path to any other.
 */
const { user, query } = useAuth()

const sessions = useMySessions()
const revoke = useRevokeMySession()
const revokeOthers = useRevokeMyOtherSessions()
const save = useUpdateProfile()
const options = useSignInOptions()

/** Which contact is being proved in the dialog. */
const verifying = ref<ContactRouteName | null>(null)

/** Other devices that are still signed in, which is what the button would end. */
const otherSessions = computed(
  () =>
    (sessions.data.value ?? []).filter(
      (s) => !s.isCurrent && !s.revokedAt && new Date(s.idleExpiresAt) > new Date(),
    ).length,
)

const displayName = ref('')
const email = ref('')
const jobTitle = ref('')
const phone = ref('')

/**
 * Seeded from the server, and re-seeded whenever it changes.
 *
 * `immediate` matters: the user is usually already in the cache when this page mounts, so
 * waiting for a change would leave the form blank over data that is right there.
 */
watch(
  user,
  (value) => {
    if (!value) return
    displayName.value = value.displayName
    email.value = value.email ?? ''
    jobTitle.value = value.jobTitle ?? ''
    phone.value = value.phone ?? ''
  },
  { immediate: true },
)

const dirty = computed(
  () =>
    user.value !== null &&
    (displayName.value !== user.value.displayName ||
      email.value !== (user.value.email ?? '') ||
      jobTitle.value !== (user.value.jobTitle ?? '') ||
      phone.value !== (user.value.phone ?? '')),
)

const fieldErrors = computed(() => {
  const error = save.error.value
  if (!(error instanceof ApiError)) return {} as Record<string, string>
  return Object.fromEntries(error.fieldErrors.map((f) => [f.field, f.message]))
})

function submit() {
  if (!dirty.value) return
  save.mutate({
    displayName: displayName.value.trim(),
    email: email.value.trim() || null,
    jobTitle: jobTitle.value.trim() || null,
    phone: phone.value.trim() || null,
  })
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <header>
      <h1 class="text-xl font-semibold tracking-tight">{{ t('userMenu.profile') }}</h1>
      <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
        {{ user?.username }} · {{ user?.roles.join(', ') || t('userMenu.noRole') }}
      </p>
    </header>

    <AsyncBoundary
      :is-loading="query.isPending.value"
      :is-error="query.isError.value"
      :error="query.error.value"
      min-height="12rem"
      @retry="query.refetch()"
    >
      <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div class="flex flex-col gap-5">
          <Card :title="t('screens.explorer.details')" :subtitle="t('screens.profile.everythingHereIsVisibleToAdministrators')">
            <form class="grid gap-3.5 sm:grid-cols-2" @submit.prevent="submit">
              <TextField
                v-model="displayName"
                :label="t('screens.users.displayName')"
                required
                :error="fieldErrors['displayName'] ?? null"
                :hint="t('screens.profile.howYourNameAppearsInTheAudit')"
              />
              <TextField
                v-model="jobTitle"
                :label="t('screens.users.jobTitle')"
                :optional-note="t('dashboard.form.optional')"
                :error="fieldErrors['jobTitle'] ?? null"
              />
              <TextField
                v-model="email"
                :label="t('auth.recover.channels.Email')"
                type="email"
                :optional-note="t('dashboard.form.optional')"
                :error="fieldErrors['email'] ?? null"
                :hint="t('screens.profile.onceVerifiedItCanBeUsedTo')"
              />
              <TextField
                v-model="phone"
                type="tel"
                :label="t('screens.profile.phone')"
                :optional-note="t('dashboard.form.optional')"
                :error="fieldErrors['phone'] ?? null"
                :hint="t('screens.profile.onceVerifiedItCanBeUsedTo')"
              />

              <div class="flex items-center gap-3 sm:col-span-2">
                <Button type="submit" variant="primary" :disabled="!dirty" :pending="save.isPending.value">
                  {{ t('screens.explorer.saveChanges') }}
                </Button>
                <span
                  v-if="save.isSuccess.value && !dirty"
                  class="text-xs text-[var(--c-success-text)]"
                  role="status"
                >
                  {{ t('screens.profile.saved') }}
                </span>
              </div>
            </form>

            <!--
              Named explicitly rather than simply omitted. Someone looking for "change my role"
              should find out here that it is not theirs to change, not conclude the page is
              incomplete.
            -->
            <p class="mt-4 border-t pt-3 text-xs text-[var(--c-text-muted)]">
              {{ t('screens.profile.yourUsernameRolesAndPermissionsCanOnly') }}
            </p>
          </Card>

          <Card
            v-if="options.data.value?.recoverByEmail || options.data.value?.recoverBySms"
            :title="t('screens.profile.passwordRecovery')"
            :subtitle="t('screens.profile.aVerifiedContactCanReceiveACode')"
          >
            <ul class="flex flex-col gap-2.5">
              <li
                v-for="contact in [
                  {
                    channel: 'email' as const,
                    label: t('auth.recover.channels.Email'),
                    value: user?.email,
                    verified: user?.emailVerified,
                    offered: options.data.value?.recoverByEmail,
                  },
                  {
                    channel: 'sms' as const,
                    label: t('phrases.phone'),
                    value: user?.phone,
                    verified: user?.phoneVerified,
                    offered: options.data.value?.recoverBySms,
                  },
                ].filter((c) => c.offered)"
                :key="contact.channel"
                class="flex flex-wrap items-center justify-between gap-2"
              >
                <div class="min-w-0">
                  <p class="text-xs text-[var(--c-text-muted)]">{{ contact.label }}</p>
                  <p class="text-sm">
                    <bdi v-if="contact.value" dir="ltr" class="truncate-name">{{ contact.value }}</bdi>
                    <template v-else>{{ t('dashboard.form.notSet') }}</template>
                  </p>
                </div>
                <span v-if="contact.verified" class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :style="{ backgroundColor: 'var(--c-success-subtle)', color: 'var(--c-success-text)' }">{{ t('screens.devices.verified') }}</span>
                <Button
                  v-else
                  size="sm"
                  :disabled="!contact.value || dirty"
                  :title="dirty ? t('screens.profile.saveYourChangesFirst') : undefined"
                  @click="verifying = contact.channel"
                >
                  {{ t('auth.secondStep.verify') }}
                </Button>
              </li>
            </ul>
          </Card>

          <Card :title="t('auth.signIn.password')">
            <ChangePasswordForm />
          </Card>
        </div>

        <div class="flex flex-col gap-5">
          <Card :title="t('settings.sections.security')">
            <!--
              "Last sign-in" is the PREVIOUS one, not the current session. Showing someone the
              session they are looking at tells them nothing; showing the one before it is how a
              person notices a sign-in that was not theirs.
            -->
            <dl class="flex flex-col gap-3">
              <div>
                <dt class="text-xs text-[var(--c-text-muted)]">
                  {{ t('screens.profile.previousSignIn') }}
                </dt>
                <dd class="tabular mt-0.5 text-sm">
                  <template v-if="user?.previousLoginAt">
                    <DateText :value="user.previousLoginAt" as="relative" />
                  </template>
                  <span v-else class="text-[var(--c-text-muted)]">
                    {{ t('screens.profile.thisIsYourFirstSignIn') }}
                  </span>
                </dd>
              </div>

              <div>
                <dt class="text-xs text-[var(--c-text-muted)]">{{ t('screens.profile.thisSignIn') }}</dt>
                <dd class="tabular mt-0.5 text-sm">
                  <I18nT v-if="user?.lastLoginIp" keypath="screens.profile.signInFrom" scope="global">
                    <template #when><DateText :value="user.lastLoginAt" as="datetime" /></template>
                    <template #address><bdi dir="ltr" class="text-[var(--c-text-muted)]">{{ user.lastLoginIp }}</bdi></template>
                  </I18nT>
                  <DateText v-else :value="user?.lastLoginAt" as="datetime" />
                </dd>
              </div>

              <div>
                <dt class="text-xs text-[var(--c-text-muted)]">{{ t('screens.users.passwordSet') }}</dt>
                <dd class="tabular mt-0.5 text-sm">
                  <DateText v-if="user?.passwordUpdatedAt" :value="user.passwordUpdatedAt" as="relative" />
                  <span v-else class="text-[var(--c-text-muted)]">—</span>
                </dd>
              </div>

              <div>
                <dt class="text-xs text-[var(--c-text-muted)]">{{ t('screens.profile.sessionExpires') }}</dt>
                <dd class="tabular mt-0.5 text-sm">
                  <span v-if="user" :title="formatDateTimeBoth(user.sessionIdleExpiresAt)">
                    <I18nT keypath="screens.profile.idleExpiry" scope="global">
                      <template #when><DateText :value="user.sessionIdleExpiresAt" as="relative" /></template>
                    </I18nT>
                  </span>
                </dd>
              </div>
            </dl>
          </Card>

          <TwoStepCard />

          <Card
            :title="t('screens.users.signedInDevices')"
            :subtitle="t('screens.users.active', { v0: formatFull(sessions.data.value?.filter((s) => !s.revokedAt).length ?? 0) })"
            flush
          >
            <SessionList
              :query="sessions"
              :revoking="revoke.isPending.value"
              @revoke="(id) => revoke.mutate(id)"
            />
            <div v-if="otherSessions > 0" class="border-t px-4 py-2.5">
              <Button
                size="sm"
                :pending="revokeOthers.isPending.value"
                @click="revokeOthers.mutate()"
              >
                {{ t('screens.profile.signOutOther', { n: formatFull(otherSessions) }, otherSessions) }}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </AsyncBoundary>

    <ContactVerifyDialog
      :channel="verifying"
      :destination="(verifying === 'email' ? user?.email : user?.phone) ?? ''"
      @close="verifying = null"
    />
  </div>
</template>
