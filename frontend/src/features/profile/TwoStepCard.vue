<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import FormMessage from '@/features/auth/FormMessage.vue'
import RecoveryCodesList from '@/features/auth/RecoveryCodesList.vue'
import TwoStepSetup from '@/features/auth/TwoStepSetup.vue'
import { useDisableTwoStep, useNewRecoveryCodes, useSignInOptions, useTwoStepStatus } from '@/api/auth'
import { ApiError } from '@/api/client'

const { t } = useI18n()

/**
 * Two-step sign-in, on the person's own profile.
 *
 * Absent where it cannot be offered, rather than a disabled button nobody can act on: without a key
 * in the server's configuration there is nothing for a person to do about it.
 */
const status = useTwoStepStatus()
const newCodes = useNewRecoveryCodes()
const disable = useDisableTwoStep()

const dialog = ref<'setup' | 'codes' | 'disable' | null>(null)

const password = ref('')
const code = ref('')
const shownCodes = ref<string[]>([])

const enabled = computed(() => status.data.value?.enabled === true)
const required = computed(() => status.data.value?.required === true)
const options = useSignInOptions()
const everyone = computed(() => options.data.value?.twoStepRequiredForEveryone === true)
const left = computed(() => status.data.value?.recoveryCodesLeft ?? 0)

function open(which: 'setup' | 'codes' | 'disable') {
  password.value = ''
  code.value = ''
  shownCodes.value = []
  newCodes.reset()
  disable.reset()
  dialog.value = which
}

function close() {
  dialog.value = null
  void status.refetch()
}

const passwordError = computed(() => field(newCodes.error.value, 'currentPassword'))
const disableError = computed(() => field(disable.error.value, 'code'))

const failure = computed(() => {
  const error = dialog.value === 'codes' ? newCodes.error.value : disable.error.value
  if (!error) return null
  if (error instanceof ApiError && error.fieldErrors.length > 0) return null
  if (error instanceof ApiError) return error.problem?.detail ?? t('dashboard.errors.somethingWrong')
  return t('auth.errors.unreachable')
})

function field(error: unknown, name: string): string | null {
  if (!(error instanceof ApiError)) return null
  return error.fieldErrors.find((f) => f.field === name)?.message ?? null
}

async function regenerate() {
  if (!password.value) return

  try {
    const result = await newCodes.mutateAsync({ currentPassword: password.value })
    shownCodes.value = result.codes
    password.value = ''
  } catch {
    password.value = ''
  }
}

async function turnOff() {
  if (!password.value || !code.value.trim()) return

  try {
    await disable.mutateAsync({ currentPassword: password.value, code: code.value })
    close()
  } catch {
    code.value = ''
  }
}
</script>

<template>
  <Card
    v-if="status.data.value?.available || enabled"
    :title="t('auth.secondStep.heading')"
    :subtitle="enabled ? t('common.on') : t('common.off')"
  >
    <template v-if="enabled">
      <p class="text-xs text-[var(--c-text-secondary)]">
        <template v-if="status.data.value?.enabledAt">
          {{ t('screens.profile.onSince') }}
          <DateText :value="status.data.value.enabledAt" as="relative" />.
        </template>
        {{ left }} {{ t('screens.profile.recovery') }} {{ left === 1 ? t('screens.profile.code') : t('screens.profile.codes') }} {{ t('screens.profile.left') }}
      </p>

      <FormMessage v-if="left <= 2" tone="warning" class="mt-3">
        {{ t('screens.profile.youAreRunningOutOfRecoveryCodes') }}
      </FormMessage>

      <div class="mt-3 flex flex-wrap gap-2">
        <Button size="sm" @click="open('codes')">{{ t('screens.profile.newRecoveryCodes') }}</Button>
        <Button v-if="!required" size="sm" variant="danger" @click="open('disable')">{{ t('screens.profile.turnOff') }}</Button>
      </div>

      <p v-if="required" class="mt-3 text-xs text-[var(--c-text-muted)]">
        <template v-if="everyone">{{ t('screens.profile.everyAccountNeedsItSoItCannot') }}</template>
        <template v-else>{{ t('screens.profile.aRoleYouHoldRequiresItSo') }}</template>
      </p>
    </template>

    <template v-else>
      <p class="text-xs text-[var(--c-text-secondary)]">
        {{ t('screens.profile.askForACodeFromAnAuthenticator') }}
      </p>
      <div class="mt-3">
        <Button size="sm" variant="primary" @click="open('setup')">{{ t('auth.twoStep.turnOn') }}</Button>
      </div>
    </template>
  </Card>

  <Modal :open="dialog === 'setup'" :title="t('pages.setUpTwoStep')" @close="close">
    <TwoStepSetup v-if="dialog === 'setup'" @finished="close" />
  </Modal>

  <Modal
    :open="dialog === 'codes'"
    :title="t('screens.profile.newRecoveryCodes')"
    :description="t('screens.profile.theseReplaceEveryCodeYouHaveNow')"
    :busy="newCodes.isPending.value"
    @close="close"
    @submit="regenerate"
  >
    <RecoveryCodesList v-if="shownCodes.length > 0" :codes="shownCodes" />

    <div v-else class="flex flex-col gap-3.5">
      <TextField
        v-model="password"
        :label="t('auth.twoStep.password')"
        type="password"
        revealable
        autocomplete="current-password"
        autofocus
        :error="passwordError"
        :disabled="newCodes.isPending.value"
      />
      <FormMessage v-if="failure" tone="warning">{{ failure }}</FormMessage>
    </div>

    <template #actions>
      <Button v-if="shownCodes.length > 0" variant="primary" @click="close">{{ t('actions.done') }}</Button>
      <template v-else>
        <Button variant="ghost" :disabled="newCodes.isPending.value" @click="close">{{ t('actions.cancel') }}</Button>
        <Button
          type="submit"
          variant="primary"
          :pending="newCodes.isPending.value"
          :disabled="!password"
        >
          {{ t('screens.profile.makeNewCodes') }}
        </Button>
      </template>
    </template>
  </Modal>

  <Modal
    :open="dialog === 'disable'"
    :title="t('screens.profile.turnOffTwoStepSignIn')"
    :description="t('screens.profile.aPasswordAloneWillThenSignYou')"
    :busy="disable.isPending.value"
    @close="close"
    @submit="turnOff"
  >
    <div class="flex flex-col gap-3.5">
      <TextField
        v-model="password"
        :label="t('auth.twoStep.password')"
        type="password"
        revealable
        autocomplete="current-password"
        autofocus
        :disabled="disable.isPending.value"
      />
      <TextField
        v-model="code"
        :label="t('screens.profile.codeFromYourAuthenticatorOrARecovery')"
        autocomplete="one-time-code"
        :error="disableError"
        :disabled="disable.isPending.value"
      />
      <FormMessage v-if="failure" tone="warning">{{ failure }}</FormMessage>
    </div>

    <template #actions>
      <Button variant="ghost" :disabled="disable.isPending.value" @click="close">{{ t('actions.cancel') }}</Button>
      <Button
        type="submit"
        variant="danger"
        :pending="disable.isPending.value"
        :disabled="!password || !code.trim()"
      >
        {{ t('screens.profile.turnOff') }}
      </Button>
    </template>
  </Modal>
</template>
