<script setup lang="ts">
import HelpTip from '@/design-system/HelpTip.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '@/design-system/Button.vue'
import TextField from '@/design-system/TextField.vue'
import AuthShell from './AuthShell.vue'
import CaptchaField from './CaptchaField.vue'
import FormMessage from './FormMessage.vue'
import SecondStepForm from './SecondStepForm.vue'
import { failureWords } from './failureWords'
import { isSecondStep, useCaptcha, useLogin, useSignInOptions, type LoginFailure } from '@/api/auth'
import { ApiError } from '@/api/client'
import { formatFull } from '@/lib/format'
import { useAppearance } from '@/lib/appearance'

/**
 * Sign in.
 *
 * "Remember me" asks for a longer session, and the server keeps the promise: the page takes the
 * number of days from it rather than stating one of its own. "Forgot password" appears only when
 * this deployment can send a code; where it cannot, the page says who can help, because a link
 * that goes nowhere is worse than none. See ADR-022.
 *
 * The second step replaces the form in place rather than being a route: there is nothing to link
 * to, and the ticket must not outlive this page.
 */
const router = useRouter()
const route = useRoute()
const { t } = useI18n()

const username = ref('')
const password = ref('')
const remember = ref(false)
const ticket = ref<string | null>(null)

const login = useLogin()
const options = useSignInOptions()

const canRecover = computed(
  () => options.data.value?.recoverByEmail === true || options.data.value?.recoverBySms === true,
)

const rememberDays = computed(() => options.data.value?.rememberDays ?? 7)

const failure = computed<LoginFailure | null>(() => {
  const error = login.error.value
  if (!(error instanceof ApiError) || error.status !== 401) return null
  return error.problem as unknown as LoginFailure | null
})

/** A failure that is not a refused sign-in: the API is down, or the network is. */
const unexpected = computed(() => {
  const error = login.error.value
  if (!error) return null
  if (error instanceof ApiError && error.status === 401) return null
  if (error instanceof ApiError && error.status === 429) {
    return t('auth.errors.tooMany')
  }
  if (error instanceof ApiError) {
    return error.problem?.title ?? t('auth.errors.responded', { status: error.status })
  }
  return t('auth.errors.unreachable')
})

/** Whether the attempt that was refused carried an answer to the captcha. */
const answered = computed(() => login.variables.value?.captchaId !== undefined)

/*
  The Persian captcha (ADR-026; MCI red line 2-3 row 3): hidden at first, asked for once the server says
  so - before the first attempt if this address has failed three times lately, or in the refusal that
  made three. Once asked, it stays for the rest of the visit: the server decides each attempt, and an
  answer it did not need costs nothing.
*/
const captchaAsked = ref(false)
const answer = ref('')
const { isDark } = useAppearance()
const captcha = useCaptcha(captchaAsked, () => (isDark.value ? 'dark' : 'light'))

watch(
  [() => options.data.value?.captchaRequired, () => failure.value?.captchaRequired],
  ([byAddress, byRefusal]) => {
    if (byAddress === true || byRefusal === true) captchaAsked.value = true
  },
  { immediate: true },
)

/** Each picture answers once: after an attempt that sent one, the next attempt needs another. */
function newPicture() {
  answer.value = ''
  void captcha.refetch()
}

const form = ref<HTMLFormElement | null>(null)

/** Back to wherever they were headed, so an expiry does not also lose the page someone had open. */
async function enter() {
  const next = typeof route.query['next'] === 'string' ? route.query['next'] : '/'
  await router.replace(next.startsWith('/') ? next : '/')
}

function focusPassword() {
  form.value?.querySelector<HTMLInputElement>('input[autocomplete="current-password"]')?.focus()
}

async function submit() {
  if (!username.value.trim() || !password.value) return

  const picture = captchaAsked.value ? captcha.data.value?.id : undefined

  try {
    const result = await login.mutateAsync({
      username: username.value.trim(),
      password: password.value,
      rememberMe: remember.value,
      ...(picture ? { captchaId: picture, captchaAnswer: answer.value.trim() } : {}),
    })
    password.value = ''

    if (isSecondStep(result)) {
      ticket.value = result.ticket
      return
    }

    await enter()
  } catch {
    // Rendered from login.error; a rejected mutation is not an unhandled failure here.
    password.value = ''
    // The picture sent is used up. One asked for only now arrives by itself, as the query wakes.
    if (picture) newPicture()
    // Back into the field that was cleared. The fields were disabled during the request, and a
    // focused element that becomes disabled hands focus to the page body: the next keystroke went
    // nowhere. Once they are enabled again, the password field takes it.
    await nextTick()
    focusPassword()
  }
}

async function startOver(why: LoginFailure | null) {
  ticket.value = null
  restarted.value = why
  login.reset()
  await nextTick()
  focusPassword()
}

/** Why the second step sent them back here. */
const restarted = ref<LoginFailure | null>(null)

function recover() {
  // In history state rather than the address: a username does not belong in a URL or a proxy log.
  void router.push({ name: 'recover', state: { identifier: username.value.trim() } })
}
</script>

<template>
  <AuthShell>
    <SecondStepForm
      v-if="ticket"
      :ticket="ticket"
      @done="enter"
      @restart="startOver"
    />

    <template v-else>
      <header>
        <h1 class="text-2xl font-semibold tracking-tight">{{ t('auth.signIn.heading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
          {{ t('auth.signIn.intro') }}
        </p>
      </header>

      <form ref="form" class="flex flex-col gap-3.5" @submit.prevent="submit">
        <TextField
          v-model="username"
          :label="t('auth.signIn.username')"
          latin
          autocomplete="username"
          required
          autofocus
          size="lg"
          :disabled="login.isPending.value"
        />
        <TextField
          v-model="password"
          :label="t('auth.signIn.password')"
          type="password"
          revealable
          autocomplete="current-password"
          required
          size="lg"
          :disabled="login.isPending.value"
        />

        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <!-- Not offered while the sign-in policy turns it off (ADR-030). -->
          <span v-if="rememberDays > 0" class="inline-flex items-center gap-1">
            <Checkbox
              class="text-[var(--c-text-secondary)]"
              v-model="remember"
              :disabled="login.isPending.value"
              :label="t('auth.signIn.remember', { n: formatFull(rememberDays) }, rememberDays)"
            />
            <HelpTip :label="t('auth.signIn.remember', { n: formatFull(rememberDays) }, rememberDays)" :text="t('auth.signIn.rememberTitle', { n: formatFull(rememberDays) }, rememberDays)" />
          </span>

          <button
            v-if="canRecover"
            type="button"
            class="rounded-[var(--radius-sm)] text-xs font-medium text-[var(--c-accent)] hover:underline"
            @click="recover"
          >
            {{ t('auth.signIn.forgot') }}
          </button>
        </div>

        <CaptchaField
          v-if="captchaAsked"
          v-model="answer"
          :image="captcha.data.value?.image ?? null"
          :alphabet="captcha.data.value?.alphabet ?? ''"
          :loading="captcha.isFetching.value"
          :disabled="login.isPending.value"
          @refresh="newPicture"
        />

        <!--
          One message, in the place the eye already is. Colour is not the only signal: the
          text says what happened, and a locked account says when it frees up.
        -->
        <FormMessage v-if="failure" tone="danger">{{ failureWords(failure, answered) }}</FormMessage>

        <FormMessage v-else-if="unexpected" tone="warning"><bdi>{{ unexpected }}</bdi></FormMessage>

        <FormMessage v-else-if="restarted" tone="warning">{{ failureWords(restarted) }}</FormMessage>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          :pending="login.isPending.value"
          :disabled="!username.trim() || !password || (captchaAsked && !answer.trim())"
        >
          {{ t('auth.signIn.submit') }}
        </Button>
      </form>

      <p class="text-center text-xs text-[var(--c-text-muted)]">
        <template v-if="canRecover">
          {{ t('auth.signIn.needAccount') }}
        </template>
        <template v-else>
          {{ t('auth.signIn.needAccess') }}
        </template>
      </p>
    </template>
  </AuthShell>
</template>
