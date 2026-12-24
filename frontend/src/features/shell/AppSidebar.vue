<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/features/auth/useAuth'
import { useLogout } from '@/api/auth'
import UserMenu from '@/features/auth/UserMenu.vue'
import BrandMark from '@/design-system/BrandMark.vue'
import Icon from '@/design-system/Icon.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import { useNews } from '@/features/help/news'
import { FOOTER_ITEMS, groupsFor, isCurrent } from './navigation'
import { useSearch } from './useSearch'
import { useSidebar } from './useSidebar'

/**
 * The application's navigation, after the Nili Design System's sidebar (ADR-034; approved by the owner on
 * 2026-12-02).
 *
 * One component in three places: docked full width, docked as the 72 px rail, and inside the phone's
 * drawer. Every row is the same row - on the rail its label is read to a screen reader and shown on hover
 * instead of beside the icon. The page the person is on is marked three ways, by more than a colour: the
 * row's ground, the accent icon, and a bar on the sidebar's inline-start edge, which is the right edge in
 * Persian.
 *
 * The foot holds rows of that one kind only - Help, Settings, the account, Collapse - every icon on the
 * same column. Theme and language, which had a row of their own there, are in the account menu
 * (the owner's comment on the proposal, 2026-12-02).
 *
 * In the drawer everything is sized for a finger, as the proposal's phone frame drew it.
 */
const props = defineProps<{ mode: 'docked' | 'drawer' }>()
const emit = defineEmits<{ close: [] }>()

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { user, isAuthenticated } = useAuth()
const logout = useLogout()
const { rail, toggleRail } = useSidebar()
const { show: showSearch } = useSearch()
/** What the keys are called on every keyboard: a name, not a word to translate. */
const SEARCH_KEYS = 'Ctrl K'
const { unseen } = useNews()

const compact = computed(() => props.mode === 'docked' && rail.value)
/** 44 px for a finger, in the drawer; 40 for a pointer. */
const rowHeight = computed(() => (props.mode === 'drawer' ? 'h-11' : 'h-10'))
const groups = computed(() => groupsFor(user.value?.permissions ?? []))

const menuOpen = ref(false)

async function signOut() {
  menuOpen.value = false
  await logout.mutateAsync().catch(() => undefined)
  await router.replace('/login')
}
</script>

<template>
  <nav :aria-label="t('nav.main')" class="flex h-full flex-col bg-[var(--c-surface)]">
    <!-- overflow-hidden: the aside no longer clips (the account menu opens past its edge), and while
         it widens from the rail the name would otherwise be drawn over the page. Docked, it is as tall
         as the bar above the page, so one line runs under both; the name starts where the rows' labels do. -->
    <div
      class="flex shrink-0 items-center gap-2.5 overflow-hidden border-b"
      :class="[mode === 'drawer' ? 'h-16' : 'h-14', compact ? 'justify-center px-0' : 'ps-4.5 pe-3']"
    >
      <RouterLink
        to="/"
        class="flex min-w-0 items-center gap-2.5 rounded-[var(--radius-md)]"
        :aria-label="t('nav.home')"
        :title="compact ? 'Quadrasense' : undefined"
      >
        <BrandMark :size="28" />
        <span v-if="!compact" class="flex min-w-0 flex-col leading-tight">
          <span class="text-sm font-semibold tracking-tight">Quadrasense</span>
          <span class="truncate text-2xs text-[var(--c-text-muted)]">{{ t('shell.subtitle') }}</span>
        </span>
      </RouterLink>
      <button
        v-if="mode === 'drawer'"
        type="button"
        class="ms-auto grid size-11 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
        :aria-label="t('shell.closeNav')"
        @click="emit('close')"
      >
        <NavIcon name="close" />
      </button>
    </div>

    <!-- relative: on the rail the labels are sr-only, which is position: absolute, and an unpositioned
         scroll box does not contain them (CLAUDE.md, "A hidden table label escapes an unpositioned scroll box"). -->
    <div class="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-3">
      <button
        type="button"
        class="flex shrink-0 items-center rounded-[var(--radius-md)] border border-[var(--c-control)] bg-[var(--c-surface)] text-sm text-[var(--c-text-secondary)] transition-colors hover:border-[var(--c-text-secondary)] hover:text-[var(--c-text)]"
        :class="compact ? 'h-10 justify-center' : ['gap-2.5 ps-3 pe-2', mode === 'drawer' ? 'h-11' : 'h-9']"
        :aria-label="t('search.title')" aria-keyshortcuts="Control+K" :title="compact ? t('search.title') : undefined"
        @click="emit('close'), showSearch()"
      >
        <Icon name="search" />
        <template v-if="!compact">
          <span class="flex-1 text-start">{{ t('search.open') }}</span>
          <kbd dir="ltr" class="rounded border px-1.5 py-0.5 font-sans text-2xs text-[var(--c-text-muted)]">{{ SEARCH_KEYS }}</kbd>
        </template>
      </button>
      <div
        v-for="(group, index) in groups"
        :key="group.key"
        role="group"
        :aria-labelledby="`nav-group-${mode}-${group.key}`"
        class="flex flex-col gap-0.5"
      >
        <p
          :id="`nav-group-${mode}-${group.key}`"
          :class="
            compact
              ? 'sr-only'
              : 'flex h-7 items-center px-3 text-2xs font-semibold tracking-wider text-[var(--c-text-muted)] uppercase'
          "
        >
          {{ t(`shell.groups.${group.key}`) }}
        </p>
        <div v-if="compact && index > 0" class="mx-3 mb-2 border-t" aria-hidden="true" />

        <RouterLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="relative flex items-center rounded-[var(--radius-md)] text-sm font-medium transition-colors"
          :class="[
            rowHeight,
            compact ? 'justify-center' : 'gap-3 px-3',
            isCurrent(item, route.path)
              ? 'bg-[var(--c-surface-sunken)] text-[var(--c-text)]'
              : 'text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]',
          ]"
          :aria-current="isCurrent(item, route.path) ? 'page' : undefined"
          :title="compact ? t(`nav.${item.key}`) : undefined"
        >
          <span
            v-if="isCurrent(item, route.path)"
            class="absolute -start-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-e-full bg-[var(--c-accent)]"
            aria-hidden="true"
          />
          <NavIcon :name="item.icon" :class="isCurrent(item, route.path) ? 'text-[var(--c-accent)]' : ''" />
          <span :class="compact ? 'sr-only' : 'min-w-0 flex-1 truncate'">{{ t(`nav.${item.key}`) }}</span>
        </RouterLink>
      </div>
    </div>

    <div class="flex shrink-0 flex-col gap-0.5 border-t px-3 py-2.5">
      <RouterLink
        v-for="item in FOOTER_ITEMS"
        :key="item.to"
        :to="item.to"
        class="relative flex items-center rounded-[var(--radius-md)] text-sm font-medium transition-colors"
        :class="[
          rowHeight,
          compact ? 'justify-center' : 'gap-3 px-3',
          item.key === 'settings' ? 'settings-link' : '',
          isCurrent(item, route.path)
            ? 'is-current bg-[var(--c-surface-sunken)] text-[var(--c-text)]'
            : 'text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]',
        ]"
        :aria-current="isCurrent(item, route.path) ? 'page' : undefined"
        :title="compact ? t(`nav.${item.key}`) : undefined"
      >
        <span
          v-if="isCurrent(item, route.path)"
          class="absolute -start-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-e-full bg-[var(--c-accent)]"
          aria-hidden="true"
        />
        <NavIcon :name="item.icon" :class="isCurrent(item, route.path) ? 'text-[var(--c-accent)]' : ''" />
        <span :class="compact ? 'sr-only' : 'min-w-0 flex-1 truncate'">{{ t(`nav.${item.key}`) }}</span>
        <span v-if="item.key === 'help' && unseen" class="rounded-full bg-[var(--c-accent)]" :class="compact ? 'absolute end-2 top-2 size-2' : 'size-2'">
          <span class="sr-only">{{ t('news.unseen') }}</span>
        </span>
      </RouterLink>

      <UserMenu
        v-if="isAuthenticated && user"
        :user="user"
        :open="menuOpen"
        :compact="compact"
        :placement="mode === 'drawer' ? 'above' : 'beside'"
        :signing-out="logout.isPending.value"
        @toggle="menuOpen = !menuOpen"
        @close="menuOpen = false"
        @sign-out="signOut"
      />

      <button
        v-if="mode === 'docked'"
        type="button"
        class="flex h-10 w-full items-center rounded-[var(--radius-md)] text-sm font-medium text-[var(--c-text-secondary)] transition-colors hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
        :class="compact ? 'justify-center' : 'gap-3 px-3 text-start'"
        :aria-expanded="!compact"
        :aria-label="compact ? t('shell.expand') : t('shell.collapseSidebar')"
        :title="compact ? t('shell.expand') : undefined"
        @click="toggleRail"
      >
        <NavIcon :name="compact ? 'expand' : 'collapse'" class="rtl:-scale-x-100" />
        <span v-if="!compact" class="min-w-0 flex-1 truncate">{{ t('shell.collapse') }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
/*
  The gear turns 45deg on hover and while Settings is open; the one flourish it gets, kept by the
  product owner and shortened to 250ms (from 400). A turn in place, so ease-in-out. Hover only
  where a fine pointer really hovers: some touch screens report hover and leave a tap's :hover
  stuck, and this one moves.
*/
.settings-link svg {
  transition: transform var(--duration-turn) var(--ease-in-out);
}

.settings-link.is-current svg {
  transform: rotate(45deg);
}

@media (hover: hover) and (pointer: fine) {
  .settings-link:hover svg {
    transform: rotate(45deg);
  }
}

:root:not([data-motion='full']) .settings-link svg {
  transition: none;
}
</style>
