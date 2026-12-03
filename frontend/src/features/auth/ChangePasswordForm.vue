<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import TextField from '@/design-system/TextField.vue'
import { refocus } from './refocus'
import { useChangePassword } from '@/api/auth'
import { ApiError } from '@/api/client'
import { formatFull } from '@/lib/format'

/**
 * Change your own password.
 *
 * The rules shown here mirror the server's, which follows NIST SP 800-63B: length is what
 * matters, character-class rules are not required, and nothing expires on a schedule. They are
 * stated up front rather than revealed by rejection - a form that only tells you the rule after
 * you break it is a form people fight with.
 *
 * The confirmation field is checked in the browser only. The server has no opinion about it,
 * because it is not a security rule: it exists so a typo does not lock somebody out of an
 * account whose password they can no longer see.
 */
const props = withDefaults(defineProps<{ minimumLength?: number }>(), { minimumLength: 12 })
const emit = defineEmits<{ changed: [] }>()

const { t } = useI18n()

const current = ref('')
const next = ref('')
const confirm = ref('')

const form = ref<HTMLFormElement | null>(null)

const change = useChangePassword()

/** The current password can only be wrong. A new one may break any of the rules, so the server's sentence about it is kept. */
function refused(field: string): string | null {
  const error = change.error.value
  return error instanceof ApiError ? (error.fieldErrors.find((f) => f.field === field)?.message ?? null) : null
}

const mismatch = computed(
  () => confirm.value.length > 0 && next.value !== confirm.value,
)

const tooShort = computed(
  () => next.value.length > 0 && next.value.length < props.minimumLength,
)

const canSubmit = computed(
  () =>
    current.value.length > 0 &&
    next.value.length >= props.minimumLength &&
    next.value === confirm.value &&
    !change.isPending.value,
)

const unexpected = computed(() => {
  const error = change.error.value
  if (!error) return null
  if (error instanceof ApiError && error.status === 400) return null
  if (error instanceof ApiError) return error.problem?.title ?? t('auth.errors.responded', { status: error.status })
  return t('auth.errors.unreachable')
})

async function submit() {
  if (!canSubmit.value) return

  try {
    await change.mutateAsync({ currentPassword: current.value, newPassword: next.value })
    current.value = ''
    next.value = ''
    confirm.value = ''
    emit('changed')
  } catch {
    // Shown from change.error.
    await refocus(form.value)
  }
}
</script>

<template>
  <form ref="form" class="flex flex-col gap-3.5" @submit.prevent="submit">
    <TextField
      v-model="current"
      :label="t('auth.changePassword.current')"
      type="password"
      revealable
      autocomplete="current-password"
      required
      :error="refused('currentPassword') ? t('auth.currentWrong') : null"
      :disabled="change.isPending.value"
    />

    <TextField
      v-model="next"
      :label="t('auth.changePassword.new')"
      type="password"
      revealable
      autocomplete="new-password"
      required
      :hint="t('auth.changePassword.hint', { n: formatFull(minimumLength) })"
      :error="
        refused('newPassword') ??
        (tooShort ? t('auth.changePassword.tooShort', { n: formatFull(minimumLength) }) : null)
      "
      :disabled="change.isPending.value"
    />

    <TextField
      v-model="confirm"
      :label="t('auth.changePassword.confirm')"
      type="password"
      revealable
      autocomplete="new-password"
      required
      :error="mismatch ? t('auth.changePassword.differ') : null"
      :disabled="change.isPending.value"
    />

    <!--
      Said before it happens, not discovered afterwards. Changing a password revokes every other
      session, which is the point of doing it when one is believed compromised - but someone who
      finds their other laptop signed out without warning reasonably reads it as a fault.
    -->
    <p class="text-xs text-[var(--c-text-muted)]">
      {{ t('auth.changePassword.signsOut') }}
    </p>

    <p
      v-if="unexpected"
      class="rounded-[var(--radius-md)] border px-2.5 py-2 text-xs"
      :style="{
        borderColor: 'var(--c-danger)',
        backgroundColor: 'var(--c-danger-subtle)',
        color: 'var(--c-danger-text)',
      }"
      role="alert"
    >
      <bdi>{{ unexpected }}</bdi>
    </p>

    <p
      v-else-if="change.isSuccess.value"
      class="rounded-[var(--radius-md)] border px-2.5 py-2 text-xs"
      :style="{
        borderColor: 'var(--c-success)',
        backgroundColor: 'var(--c-success-subtle)',
        color: 'var(--c-success-text)',
      }"
      role="status"
    >
      {{ t('auth.changePassword.changed') }}
    </p>

    <div>
      <Button type="submit" variant="primary" :pending="change.isPending.value" :disabled="!canSubmit">
        {{ t('auth.changePassword.submit') }}
      </Button>
    </div>
  </form>
</template>
