<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import TextField from '@/design-system/TextField.vue'
import FormMessage from './FormMessage.vue'
import QrCode from './QrCode.vue'
import RecoveryCodesList from './RecoveryCodesList.vue'
import { refocus } from './refocus'
import { useBeginTwoStep, useConfirmTwoStep, type TwoStepSetupResponse } from '@/api/auth'
import { ApiError } from '@/api/client'

/**
 * Setting up an authenticator: the password, then a code to prove the app has the secret, then the
 * recovery codes.
 *
 * Used in a dialog on the profile and as a whole page when a role demands it, so it owns no chrome.
 * Nothing changes on the server until the first good code, so walking away at any point leaves the
 * account as it was.
 */
const emit = defineEmits<{ finished: [] }>()

const { t } = useI18n()

const stage = ref<'password' | 'scan' | 'codes'>('password')
const password = ref('')
const code = ref('')
const setup = ref<TwoStepSetupResponse | null>(null)
const recoveryCodes = ref<string[]>([])
const saved = ref(false)

/** The form of the stage that is open. */
const form = ref<HTMLFormElement | null>(null)

const begin = useBeginTwoStep()
const confirm = useConfirmTwoStep()

// The server answers each of these fields for one reason, so the words are ours.
const beginError = computed(() => (refused(begin.error.value, 'currentPassword') ? t('auth.currentWrong') : null))
const beginFailure = computed(() => problem(begin.error.value))
const confirmError = computed(() => (refused(confirm.error.value, 'code') ? t('auth.twoStep.codeWrong') : null))
const confirmFailure = computed(() => problem(confirm.error.value))

function refused(error: unknown, field: string): boolean {
  return error instanceof ApiError && error.fieldErrors.some((f) => f.field === field)
}

function problem(error: unknown): string | null {
  if (!error) return null
  if (error instanceof ApiError && error.fieldErrors.length > 0) return null
  if (error instanceof ApiError && error.status === 429) {
    return t('auth.errors.tooManyHere')
  }
  if (error instanceof ApiError) return error.problem?.detail ?? t('auth.errors.somethingWrong')
  return t('auth.errors.unreachable')
}

async function submitPassword() {
  if (!password.value) return

  try {
    setup.value = await begin.mutateAsync({ currentPassword: password.value })
    password.value = ''
    stage.value = 'scan'
  } catch {
    password.value = ''
    await refocus(form.value)
  }
}

async function submitCode() {
  if (code.value.replace(/\s/g, '').length !== 6) return

  try {
    const result = await confirm.mutateAsync({ code: code.value })
    recoveryCodes.value = result.codes
    stage.value = 'codes'
  } catch {
    code.value = ''
    await refocus(form.value)
  }
}
</script>

<template>
  <form v-if="stage === 'password'" ref="form" class="flex flex-col gap-3.5" @submit.prevent="submitPassword">
    <p class="text-sm text-[var(--c-text-secondary)]">
      {{ t('auth.twoStep.intro') }}
    </p>
    <TextField
      v-model="password"
      :label="t('auth.twoStep.password')"
      type="password"
      revealable
      autocomplete="current-password"
      autofocus
      :error="beginError"
      :disabled="begin.isPending.value"
    />
    <FormMessage v-if="beginFailure" tone="warning"><bdi>{{ beginFailure }}</bdi></FormMessage>
    <div class="flex justify-end">
      <Button type="submit" variant="primary" :pending="begin.isPending.value" :disabled="!password">
        {{ t('auth.twoStep.continue') }}
      </Button>
    </div>
  </form>

  <form v-else-if="stage === 'scan'" ref="form" class="flex flex-col gap-3.5" @submit.prevent="submitCode">
    <div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <QrCode v-if="setup" :value="setup.uri" />
      <div class="flex min-w-0 flex-col gap-2 text-sm text-[var(--c-text-secondary)]">
        <p>{{ t('auth.twoStep.scan') }}</p>
        <p class="text-xs">{{ t('auth.twoStep.byHand') }}</p>
        <code
          dir="ltr"
          class="rounded-[var(--radius-sm)] border bg-[var(--c-surface-sunken)] px-2 py-1 font-mono text-xs break-all text-[var(--c-text)]"
        >{{ setup?.secret }}</code>
      </div>
    </div>

    <TextField
      v-model="code"
      :label="t('auth.twoStep.code')"
      autocomplete="one-time-code"
      inputmode="numeric"
      :maxlength="7"
      code
      autofocus
      :error="confirmError"
      :disabled="confirm.isPending.value"
    />
    <FormMessage v-if="confirmFailure" tone="warning"><bdi>{{ confirmFailure }}</bdi></FormMessage>
    <div class="flex justify-end">
      <Button
        type="submit"
        variant="primary"
        :pending="confirm.isPending.value"
        :disabled="code.replace(/\s/g, '').length !== 6"
      >
        {{ t('auth.twoStep.turnOn') }}
      </Button>
    </div>
  </form>

  <div v-else class="flex flex-col gap-3.5">
    <FormMessage tone="success">
      {{ t('auth.twoStep.on') }}
    </FormMessage>
    <p class="text-sm text-[var(--c-text-secondary)]">
      {{ t('auth.twoStep.save') }}
    </p>
    <RecoveryCodesList :codes="recoveryCodes" />
    <label class="flex cursor-pointer items-center gap-2 text-xs text-[var(--c-text-secondary)]">
      <input v-model="saved" type="checkbox" class="size-3.5 accent-[var(--c-accent)]" />
      {{ t('auth.twoStep.saved') }}
    </label>
    <div class="flex justify-end">
      <Button variant="primary" :disabled="!saved" @click="emit('finished')">{{ t('auth.twoStep.done') }}</Button>
    </div>
  </div>
</template>
