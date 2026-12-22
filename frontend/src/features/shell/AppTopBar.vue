<script setup lang="ts">
import { computed, inject } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { headerSource } from './headerSource'
import { RouterLink } from 'vue-router'
import NotificationBell from '@/features/notifications/NotificationBell.vue'
import UploadIndicator from '@/features/imports/UploadIndicator.vue'
import BrandMark from '@/design-system/BrandMark.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import { useSidebar } from './useSidebar'

// The shell owns the drawer, running upload and data date. The page supplies
// the heading and actions, including on pages with a secondary side menu.
const props = defineProps<{ fresh?: boolean }>()
const { t } = useI18n()
const { drawerOpen, openDrawer } = useSidebar()
const feed = inject(headerSource, null)
const mountedInShell = feed !== null
const source = computed(() => props.fresh ? feed?.value : undefined)
const missing = computed(() => source.value?.missingBusinessDates.length ?? 0)
const days = computed(() => source.value?.daysBehind ?? 0)
const late = computed(() => missing.value > 0 || days.value > 45)
const dateMessage = computed(() => missing.value ? 'shell.missingDays' : late.value ? 'shell.oldData' : 'shell.currentData')
</script>

<template>
  <div class="mx-auto flex h-[3.5rem] w-full max-w-[1600px] items-center gap-x-[0.75rem] px-5">
    <button
      type="button"
      class="-ms-3 grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] lg:hidden"
      :aria-label="t('shell.openNav')" :aria-expanded="drawerOpen" @click="openDrawer"
    >
      <NavIcon name="menu" />
    </button>
    <RouterLink v-if="mountedInShell" to="/" class="shrink-0 lg:hidden" :aria-label="t('nav.home')">
      <BrandMark :size="24" />
    </RouterLink>
    <slot />
    <UploadIndicator v-if="mountedInShell" />
    <RouterLink
      v-if="source?.latestBusinessDate" to="/imports"
      class="tabular inline-flex h-[1.75rem] shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]"
    >
      <span class="size-[0.375rem] rounded-full" :class="late ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'" aria-hidden="true" />
      <span class="sr-only lg:not-sr-only" :class="{ 'font-medium text-[var(--c-warning-text)]': late }">
        <I18nT :keypath="dateMessage" scope="global" :plural="missing || days">
          <template #date><DateText :value="source.latestBusinessDate" /></template>
          <template #n>{{ formatFull(missing || days) }}</template>
        </I18nT>
      </span>
    </RouterLink>
    <slot name="actions" />
    <NotificationBell v-if="mountedInShell" />
  </div>
</template>
