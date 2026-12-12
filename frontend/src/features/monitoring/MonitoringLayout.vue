<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/features/auth/useAuth'
import { monitorSections } from './sections'
const { can } = useAuth()
const { t } = useI18n()
const sections = computed(() => monitorSections.filter(s => can(s.permission)))
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b">
      <h1 class="pb-3 text-xl font-semibold tracking-tight">{{ t('nav.monitoring') }}</h1>
      <nav :aria-label="t('nav.monitoring')" class="flex flex-wrap gap-5">
        <RouterLink v-for="section in sections" :key="section.path" :to="'/monitoring/' + section.path"
          class="border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--c-text-secondary)] hover:text-[var(--c-text)] aria-[current=page]:border-[var(--c-accent)] aria-[current=page]:text-[var(--c-accent)]">
          {{ t(section.title) }}
        </RouterLink>
      </nav>
    </header>
    <RouterView />
  </div>
</template>
