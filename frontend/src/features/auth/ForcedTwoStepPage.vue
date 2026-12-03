<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '@/design-system/Button.vue'
import TwoStepSetup from './TwoStepSetup.vue'
import { useAuth } from './useAuth'
import { useLogout, useSignInOptions } from '@/api/auth'

/**
 * When two-step sign-in is required and not set up yet: of every account, as it ships (ADR-027), or by a
 * role where a deployment has turned that off. The page says which, because "a role you hold" was the
 * wrong reason for every account the day everyone needed one.
 *
 * The same shape as the forced password change, and for the same reason: the API refuses everything
 * else until this is done, so the application around it would be a menu of links that all fail.
 */
const { t } = useI18n()
const router = useRouter()
const { user } = useAuth()
const logout = useLogout()
const options = useSignInOptions()
const everyone = computed(() => options.data.value?.twoStepRequiredForEveryone === true)

async function finished() {
  await router.replace('/')
}

async function signOut() {
  await logout.mutateAsync().catch(() => undefined)
  await router.replace('/login')
}
</script>

<template>
  <div class="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
    <div class="w-full max-w-lg">
      <div class="mb-7">
        <h1 class="text-lg font-semibold tracking-tight">{{ t('auth.twoStep.heading') }}</h1>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">
          <template v-if="user">{{ t('auth.signedInAs', { name: user.displayName }) }}</template>
          {{ everyone ? t('auth.twoStep.everyone') : t('auth.twoStep.byRole') }}
        </p>
      </div>

      <section
        class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <TwoStepSetup @finished="finished" />
      </section>

      <div class="mt-4 text-center">
        <Button variant="ghost" size="sm" :pending="logout.isPending.value" @click="signOut">
          {{ t('auth.signOutInstead') }}
        </Button>
      </div>
    </div>
  </div>
</template>
