<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '@/design-system/Button.vue'
import { useAuth } from './useAuth'
import { formatFull } from '@/lib/format'

/**
 * Shown when a signed-in user opens something they cannot reach.
 *
 * It names the permission. That looks like leaking internal detail and is the opposite: without
 * it the user has to describe the screen to an administrator from memory, and the administrator
 * has to guess which of seventeen permissions they mean. With it, the request becomes "please
 * grant me tac.activate", which is one click on the user's detail page.
 *
 * A silent redirect to the dashboard was the alternative. It makes every link someone lacks
 * access to look broken.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { user } = useAuth()

/** The one permission that opens the page, or the several of which any does: the router joins them with "or". */
const permissions = computed(() =>
  typeof route.query['permission'] === 'string' ? route.query['permission'].split(' or ') : [],
)
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col items-start gap-4 py-16">
    <h1 class="text-xl font-semibold tracking-tight">{{ t('auth.noAccess.heading') }}</h1>

    <p class="text-sm text-[var(--c-text-secondary)]">
      <I18nT v-if="user" keypath="auth.noAccess.cannotNamed" scope="global">
        <template #username><bdi>{{ user.username }}</bdi></template>
      </I18nT>
      <template v-else>{{ t('auth.noAccess.cannot') }}</template>
      {{ ' ' }}
      <I18nT v-if="permissions.length > 0" keypath="auth.noAccess.requires" scope="global">
        <template #permission>
          <template v-for="(code, index) in permissions" :key="code">
            <template v-if="index > 0">{{ t('auth.noAccess.or') }}</template>
            <code
              dir="ltr"
              class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-1 py-0.5 text-xs"
              >{{ code }}</code
            >
          </template>
        </template>
      </I18nT>
    </p>

    <p class="text-sm text-[var(--c-text-secondary)]">
      {{ t('auth.noAccess.ask') }}
    </p>

    <div v-if="user" class="mt-2 rounded-[var(--radius-md)] border p-3">
      <p class="text-xs text-[var(--c-text-muted)]">{{ t('auth.noAccess.hold') }}</p>
      <p class="mt-1 text-sm">
        <template v-for="(role, index) in user.roles" :key="role">{{ index > 0 ? t('lists.separator') : '' }}<bdi>{{ role }}</bdi></template>
        <template v-if="user.roles.length === 0">{{ t('auth.noAccess.noRole') }}</template>
        <span class="text-[var(--c-text-muted)]">
          · {{ t('userMenu.permissions', { n: formatFull(user.permissions.length) }, user.permissions.length) }}
        </span>
      </p>
    </div>

    <div class="mt-2 flex gap-2">
      <Button variant="primary" @click="router.push('/')">{{ t('auth.noAccess.dashboard') }}</Button>
      <Button @click="router.back()">{{ t('auth.noAccess.back') }}</Button>
    </div>
  </div>
</template>
