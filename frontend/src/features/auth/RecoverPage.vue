<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '@/design-system/Button.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import TextField from '@/design-system/TextField.vue'
import AuthShell from './AuthShell.vue'
import CaptchaField from './CaptchaField.vue'
import FormMessage from './FormMessage.vue'
import { refocus } from './refocus'
import {
  useCaptcha,
  useCompleteRecovery,
  useSignInOptions,
  useStartRecovery,
  type CaptchaAnswer,
  type ContactChannelName,
} from '@/api/auth'
import { ApiError } from '@/api/client'
import { useAppearance } from '@/lib/appearance'
import { formatFull } from '@/lib/format'

/**
 * Getting back into an account.
 *
 * The wording after "Send code" is careful, and the reason is the whole design (ADR-022): the
 * server answers the same whether or not the account exists, so this page cannot know whether a
 * code went anywhere. It says what is true for everyone, and offers no hint such as a masked
 * address, which would say the account exists.
 *
 * The rules shown for a new password are those of the change-password form.
 */
const MINIMUM_LENGTH = 12
const RESEND_SECONDS = 60

const { t } = useI18n()

const options = useSignInOptions()
const start = useStartRecovery()
const complete = useCompleteRecovery()

const stage = ref<'identify' | 'code' | 'done'>('identify')

/** The form of the stage that is open. */
const form = ref<HTMLFormElement | null>(null)

/** From the sign-in page, through history state: a username does not belong in the address. */
const remembered = (history.state as { identifier?: unknown } | null)?.identifier
const identifier = ref(typeof remembered === 'string' ? remembered : '')

const code = ref('')
const password = ref('')
const confirm = ref('')

const channels = computed(() => {
  const available: Array<{ value: ContactChannelName; label: string }> = []
  if (options.data.value?.recoverByEmail) available.push({ value: 'Email', label: t('auth.recover.channels.Email') })
  if (options.data.value?.recoverBySms) available.push({ value: 'Sms', label: t('auth.recover.channels.Sms') })
  return available
})

const chosen = ref<ContactChannelName | null>(null)
const channel = computed(() => chosen.value ?? channels.value[0]?.value ?? 'Email')

const minutes = computed(() => options.data.value?.codeMinutes ?? 10)

/** True for everyone: this page does not know whether the account exists. */
const sent = computed(() =>
  t(
    channel.value === 'Email' ? 'auth.recover.sentEmail' : 'auth.recover.sentSms',
    { n: formatFull(minutes.value) },
    minutes.value,
  ),
)

/*
  The Persian captcha, once five codes have failed from here or for this name (ADR-026; the red line's
  "five elsewhere"). The server names it among a step's errors; from then on it stays.
*/
const captchaAsked = ref(false)
const answer = ref('')
const { isDark } = useAppearance()
const captcha = useCaptcha(captchaAsked, () => (isDark.value ? 'dark' : 'light'))

/** Why the captcha stands in the way: it was not answered, or what was sent was wrong. */
function captchaMessage(error: unknown, sent: CaptchaAnswer | undefined): string | null {
  if (!(error instanceof ApiError)) return null
  const fields = error.fieldErrors.map((f) => f.field)
  if (!fields.includes('captcha')) return null

  // Beside a wrong code: the code was looked at, so the captcha was not what failed. The next try needs it.
  if (fields.includes('code')) return t('auth.captcha.missingToo')
  return t(sent?.captchaId ? 'auth.captcha.wrong' : 'auth.captcha.missing')
}

const startCaptcha = computed(() => captchaMessage(start.error.value, start.variables.value))
const completeCaptcha = computed(() => captchaMessage(complete.error.value, complete.variables.value))

watch([startCaptcha, completeCaptcha], ([sending, completing]) => {
  if (sending || completing) captchaAsked.value = true
})

/** The answer to send, when a picture is showing. */
function withCaptcha(): CaptchaAnswer {
  const id = captchaAsked.value ? captcha.data.value?.id : undefined
  return id ? { captchaId: id, captchaAnswer: answer.value.trim() } : {}
}

/** A picture answers once, whatever the outcome; the next step needs another. */
function newPicture() {
  answer.value = ''
  void captcha.refetch()
}

const answered = computed(() => !captchaAsked.value || answer.value.trim().length > 0)

const sendFailure = computed(() => startCaptcha.value ?? describe(start.error.value))

/** A code can only be wrong. A password may break any of the rules, so the server's sentence about it is kept. */
function refused(field: string): string | null {
  const error = complete.error.value
  return error instanceof ApiError ? (error.fieldErrors.find((f) => f.field === field)?.message ?? null) : null
}

const codeError = computed(() => (refused('code') ? t('auth.recover.codeWrong') : null))
const passwordError = computed(
  () => refused('newPassword') ?? (tooShort.value ? t('auth.recover.tooShort', { n: formatFull(MINIMUM_LENGTH) }) : null),
)

const completeFailure = computed(() => {
  const error = complete.error.value
  return error instanceof ApiError && error.status === 400 ? null : describe(error)
})

function describe(error: unknown): string | null {
  if (!error) return null
  if (error instanceof ApiError && error.status === 429) {
    return t('auth.errors.tooMany')
  }
  if (error instanceof ApiError) return error.problem?.title ?? t('auth.errors.somethingWrong')
  return t('auth.errors.unreachable')
}

const mismatch = computed(() => confirm.value.length > 0 && password.value !== confirm.value)
const tooShort = computed(() => password.value.length > 0 && password.value.length < MINIMUM_LENGTH)

const canComplete = computed(
  () =>
    code.value.replace(/\s/g, '').length === 6 &&
    password.value.length >= MINIMUM_LENGTH &&
    password.value === confirm.value &&
    answered.value,
)

// ------------------------------------------------------------------ asking again

const wait = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

function startWaiting() {
  wait.value = RESEND_SECONDS
  if (timer) clearInterval(timer)
  timer = setInterval(() => {
    wait.value -= 1
    if (wait.value <= 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

async function send() {
  if (!identifier.value.trim()) return

  const picture = withCaptcha()

  try {
    await start.mutateAsync({ identifier: identifier.value.trim(), channel: channel.value, ...picture })
  } catch {
    if (picture.captchaId) newPicture()
    await refocus(form.value)
    return
  }

  if (picture.captchaId) newPicture()
  startWaiting()

  if (stage.value === 'identify') stage.value = 'code'
  // Another code for the form already open: the button that asked for it is off until the next may be.
  else await refocus(form.value)
}

async function submit() {
  if (!canComplete.value) return

  // From here on the page speaks of this code, not of another that could not be sent.
  start.reset()

  const picture = withCaptcha()

  try {
    await complete.mutateAsync({
      identifier: identifier.value.trim(),
      code: code.value,
      newPassword: password.value,
      ...picture,
    })
  } catch {
    if (picture.captchaId) newPicture()
    await refocus(form.value)
    return
  }

  code.value = ''
  password.value = ''
  confirm.value = ''
  stage.value = 'done'
}
</script>

<template>
  <AuthShell :subtitle="t('auth.recovery')">
    <!-- ================================================================== nothing to send with -->
    <template v-if="options.isSuccess.value && channels.length === 0">
      <header>
        <h1 class="text-2xl font-semibold tracking-tight">{{ t('auth.recover.heading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
          {{ t('auth.recover.cannot') }}
        </p>
      </header>
      <RouterLink
        :to="{ name: 'login' }"
        class="text-sm font-medium text-[var(--c-accent)] hover:underline"
      >
        {{ t('auth.backToSignIn') }}
      </RouterLink>
    </template>

    <!-- ================================================================== who -->
    <template v-else-if="stage === 'identify'">
      <header>
        <h1 class="text-2xl font-semibold tracking-tight">{{ t('auth.recover.heading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
          {{ t('auth.recover.intro') }}
        </p>
      </header>

      <form ref="form" class="flex flex-col gap-3.5" @submit.prevent="send">
        <TextField
          v-model="identifier"
          :label="t('auth.recover.identifier')"
          latin
          autocomplete="username"
          required
          autofocus
          size="lg"
          :disabled="start.isPending.value"
        />

        <div v-if="channels.length > 1" class="flex flex-col gap-1">
          <span class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('auth.recover.sendBy') }}</span>
          <SegmentedControl
            class="self-start"
            :model-value="channel"
            :options="channels"
            :label="t('auth.recover.sendBy')"
            @update:model-value="chosen = $event"
          />
        </div>

        <CaptchaField
          v-if="captchaAsked"
          v-model="answer"
          :image="captcha.data.value?.image ?? null"
          :alphabet="captcha.data.value?.alphabet ?? ''"
          :loading="captcha.isFetching.value"
          :disabled="start.isPending.value"
          @refresh="newPicture"
        />

        <FormMessage v-if="sendFailure" tone="warning"><bdi>{{ sendFailure }}</bdi></FormMessage>
        <FormMessage v-else-if="options.isError.value" tone="warning">
          {{ t('auth.errors.unreachable') }}
        </FormMessage>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          :pending="start.isPending.value"
          :disabled="!identifier.trim() || !options.isSuccess.value || !answered"
        >
          {{ t('auth.recover.send') }}
        </Button>
      </form>

      <RouterLink
        :to="{ name: 'login' }"
        class="self-center text-xs text-[var(--c-text-muted)] hover:underline"
      >
        {{ t('auth.backToSignIn') }}
      </RouterLink>
    </template>

    <!-- ================================================================== the code -->
    <template v-else-if="stage === 'code'">
      <header>
        <h1 class="text-2xl font-semibold tracking-tight">{{ t('auth.recover.codeHeading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]" role="status">
          {{ sent }}
        </p>
      </header>

      <form ref="form" class="flex flex-col gap-3.5" @submit.prevent="submit">
        <TextField
          v-model="code"
          :label="t('auth.recover.code')"
          autocomplete="one-time-code"
          inputmode="numeric"
          :maxlength="7"
          code
          autofocus
          size="lg"
          required
          :error="codeError"
          :disabled="complete.isPending.value"
        />
        <TextField
          v-model="password"
          :label="t('auth.recover.newPassword')"
          type="password"
          revealable
          autocomplete="new-password"
          required
          size="lg"
          :error="passwordError"
          :hint="t('auth.recover.hint', { n: formatFull(MINIMUM_LENGTH) })"
          :disabled="complete.isPending.value"
        />
        <TextField
          v-model="confirm"
          :label="t('auth.recover.repeat')"
          type="password"
          revealable
          autocomplete="new-password"
          required
          size="lg"
          :error="mismatch ? t('auth.recover.differ') : null"
          :disabled="complete.isPending.value"
        />

        <CaptchaField
          v-if="captchaAsked"
          v-model="answer"
          :image="captcha.data.value?.image ?? null"
          :alphabet="captcha.data.value?.alphabet ?? ''"
          :loading="captcha.isFetching.value"
          :disabled="complete.isPending.value"
          @refresh="newPicture"
        />

        <FormMessage v-if="completeCaptcha" tone="warning">{{ completeCaptcha }}</FormMessage>
        <FormMessage v-else-if="completeFailure" tone="warning"><bdi>{{ completeFailure }}</bdi></FormMessage>
        <!-- "Send the code again", refused. -->
        <FormMessage v-else-if="sendFailure" tone="warning"><bdi>{{ sendFailure }}</bdi></FormMessage>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          :pending="complete.isPending.value"
          :disabled="!canComplete"
        >
          {{ t('auth.recover.set') }}
        </Button>
      </form>

      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <button
          type="button"
          class="rounded-[var(--radius-sm)] font-medium text-[var(--c-accent)] hover:underline disabled:cursor-not-allowed disabled:text-[var(--c-text-muted)] disabled:no-underline"
          :disabled="wait > 0 || start.isPending.value"
          @click="send"
        >
          {{ wait > 0 ? t('auth.recover.sendAgainIn', { n: formatFull(wait) }) : t('auth.recover.sendAgain') }}
        </button>
        <RouterLink :to="{ name: 'login' }" class="text-[var(--c-text-muted)] hover:underline">
          {{ t('auth.backToSignIn') }}
        </RouterLink>
      </div>
    </template>

    <!-- ================================================================== done -->
    <template v-else>
      <header>
        <h1 class="text-2xl font-semibold tracking-tight">{{ t('auth.recover.doneHeading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]" role="status">
          {{ t('auth.recover.done') }}
        </p>
      </header>
      <RouterLink
        :to="{ name: 'login' }"
        class="inline-flex items-center justify-center rounded-[var(--radius-md)] bg-[var(--c-accent)] px-4 py-2 text-sm font-medium text-[var(--c-accent-text)] hover:bg-[var(--c-accent-hover)]"
      >
        {{ t('auth.recover.goToSignIn') }}
      </RouterLink>
    </template>
  </AuthShell>
</template>
