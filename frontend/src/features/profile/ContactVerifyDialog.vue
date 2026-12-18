<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import FormMessage from '@/features/auth/FormMessage.vue'
import { useConfirmContact, useSendContactCode, type ContactRouteName } from '@/api/auth'
import { ApiError } from '@/api/client'

const { t } = useI18n()

/**
 * Proving an e-mail address or a phone number: the password, then the code sent to it.
 *
 * The password comes first so that an open session cannot point recovery at someone else's phone.
 * See ADR-022, Decision 2.
 */
const props = defineProps<{
  channel: ContactRouteName | null
  /** The contact as it stands on the profile. */
  destination: string
}>()

const emit = defineEmits<{ close: [] }>()

const send = useSendContactCode()
const confirm = useConfirmContact()

const stage = ref<'password' | 'code'>('password')
const password = ref('')
const code = ref('')

watch(
  () => props.channel,
  () => {
    stage.value = 'password'
    password.value = ''
    code.value = ''
    send.reset()
    confirm.reset()
  },
)

const noun = computed(() => (props.channel === 'email' ? t('screens.profile.emailAddress') : t('screens.lookup.phoneNumber')))
const busy = computed(() => send.isPending.value || confirm.isPending.value)

function field(error: unknown, name: string): string | null {
  if (!(error instanceof ApiError)) return null
  return error.fieldErrors.find((f) => f.field === name)?.message ?? null
}

const passwordError = computed(() => field(send.error.value, 'currentPassword'))
const codeError = computed(() => field(confirm.error.value, 'code'))

const failure = computed(() => {
  const error = stage.value === 'password' ? send.error.value : confirm.error.value
  if (!error) return null
  if (error instanceof ApiError && error.fieldErrors.length > 0) return null
  if (error instanceof ApiError && error.status === 429) {
    return t('auth.errors.tooManyHere')
  }
  if (error instanceof ApiError) return error.problem?.detail ?? t('dashboard.errors.somethingWrong')
  return t('auth.errors.unreachable')
})

async function next() {
  if (!props.channel) return

  if (stage.value === 'password') {
    if (!password.value) return

    try {
      await send.mutateAsync({ channel: props.channel, currentPassword: password.value })
      password.value = ''
      stage.value = 'code'
    } catch {
      password.value = ''
    }

    return
  }

  if (code.value.replace(/\s/g, '').length !== 6) return

  try {
    await confirm.mutateAsync({ channel: props.channel, code: code.value })
    emit('close')
  } catch {
    code.value = ''
  }
}
</script>

<template>
  <Modal
    :open="channel !== null"
    :title="t('screens.profile.verifyYour', { v0: noun })"
    :description="
      stage === 'password'
        ? t('screens.profile.aVerifiedCanBeUsedToReset', { v0: noun })
        : t('screens.profile.aCodeIsOnItsWayTo', { v0: destination })
    "
    :busy="busy"
    @close="emit('close')"
    @submit="next"
  >
    <div class="flex flex-col gap-3.5">
      <TextField
        v-if="stage === 'password'"
        key="password"
        v-model="password"
        :label="t('auth.twoStep.password')"
        type="password"
        revealable
        autocomplete="current-password"
        autofocus
        :error="passwordError"
        :disabled="busy"
      />
      <TextField
        v-else
        key="code"
        v-model="code"
        :label="t('auth.recover.code')"
        autocomplete="one-time-code"
        inputmode="numeric"
        :maxlength="7"
        code
        autofocus
        :error="codeError"
        :disabled="busy"
      />
      <FormMessage v-if="failure" tone="warning">{{ failure }}</FormMessage>
    </div>

    <template #actions>
      <Button variant="ghost" :disabled="busy" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button
        type="submit"
        variant="primary"
        :pending="busy"
        :disabled="stage === 'password' ? !password : code.replace(/\s/g, '').length !== 6"
      >
        {{ stage === 'password' ? t('auth.recover.send') : t('auth.secondStep.verify') }}
      </Button>
    </template>
  </Modal>
</template>
