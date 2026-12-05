<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { CurrentUser } from '@/api/auth'
import NavIcon from '@/design-system/NavIcon.vue'
import SegmentedControl, { type SegmentOption } from '@/design-system/SegmentedControl.vue'
import ThemeIcon from '@/design-system/ThemeIcon.vue'
import { optionsOf, useAppearance } from '@/lib/appearance'
import { formatFull } from '@/lib/format'

/**
 * The account menu, at the foot of the sidebar (ADR-034).
 *
 * Shows the roles rather than only the name. On a system where what you can see depends entirely
 * on your role, "signed in as Ada Analyst · Analyst" answers a question people otherwise ask
 * support: why can I not see the Imports tab.
 *
 * It also holds the two settings a person changes from anywhere, theme and language, under
 * Preferences (the owner's comment on the sidebar proposal, 2026-12-02). They had a row of their own
 * in the sidebar's foot: a round button and a pill among rows, the theme icon off the column every
 * other icon shares. Here they are the Appearance page's own choices - System, Light and Dark, where
 * the button could only flip between two, and each language by its own name - and the rest of the
 * look stays on that page.
 *
 * Built from a button and a positioned panel rather than a library popover: a disclosure, not a
 * role="menu". Links, a button and two radio groups need no menu's arrow keys, and a menu role
 * promises them - it did, and kept none of the promise. What a disclosure owes is all here:
 * `aria-expanded` and `aria-controls`, Escape and outside-click to close, focus back on the button
 * when Escape closes it (the panel's items are removed with it, and focus fell to the page), and
 * closing when focus moves on past the last item.
 *
 * Docked, it opens beside the sidebar with its foot level with the button's, so the sidebar stays
 * in view, rail or full width alike; in the phone's drawer it opens upward over the drawer, and
 * everything in it is sized for a finger. In a window too short for it - a phone on its side - it
 * scrolls, instead of losing its top past the window's. It arrives from its own corner (150ms,
 * opacity and a 3% scale) and closes at once: the reader asked for it and is watching it arrive;
 * when it closes they are not.
 */
const props = withDefaults(
  defineProps<{
    user: CurrentUser
    open: boolean
    signingOut?: boolean
    /** The sidebar is collapsed to its rail: the avatar alone, the name still read to a screen reader. */
    compact?: boolean
    /** Beside the docked sidebar, or above the button inside the phone's drawer. */
    placement?: 'beside' | 'above'
  }>(),
  { signingOut: false, compact: false, placement: 'beside' },
)

const emit = defineEmits<{ toggle: []; close: []; signOut: [] }>()

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panelId = useId()
const preferencesId = useId()
const { t } = useI18n()
const { appearance, isDark, set } = useAppearance()

/** In the phone's drawer: 44 px rows and 36 px segments, where a pointer has 36 and 24. */
const touch = computed(() => props.placement === 'above')

const initials = computed(() =>
  props.user.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || props.user.username.slice(0, 2).toUpperCase(),
)

/** A quantity, so Persian digits in Persian; the plural still chooses by the number. */
const permissions = computed(() => {
  const count = props.user.permissions.length
  return t('userMenu.permissions', { n: formatFull(count) }, count)
})

const themes = computed<SegmentOption<string>[]>(() =>
  optionsOf('theme').map((value) => ({ value, label: t(`appearance.theme.${value}`) })),
)

/** Each language by its own name, marked as that language, so a person who cannot read the other
 *  one still finds theirs - and a screen reader says it in its own voice. */
const languages = computed<SegmentOption<string>[]>(() =>
  optionsOf('language').map((value) => ({ value, label: t(`language.${value}`), lang: value })),
)

function onDocumentPointerDown(event: PointerEvent) {
  if (!props.open) return
  if (root.value && !root.value.contains(event.target as Node)) emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !props.open) return
  // Focus goes back to the button only if it was in the menu; Escape pressed elsewhere still
  // closes the menu but leaves focus where it is.
  if (root.value?.contains(document.activeElement)) trigger.value?.focus()
  emit('close')
}

/** Tabbing past the last item leaves the menu; an open panel behind the focus is a trap for the eye. */
function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (props.open && next && root.value && !root.value.contains(next)) emit('close')
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="root" class="relative" @focusout="onFocusOut">
    <!--
      The same row as the sidebar's others: the avatar centred on their icons' column and the name
      starting where their labels do (px-2 and a 28 px avatar against px-3 and a 20 px icon).
      overflow-hidden: the sidebar no longer clips, so that the panel can open past its edge, and
      while it widens from the rail this button keeps its own contents in.
    -->
    <button
      ref="trigger"
      type="button"
      class="flex w-full items-center overflow-hidden rounded-[var(--radius-md)] text-start transition-colors hover:bg-[var(--c-surface-hover)] aria-expanded:bg-[var(--c-surface-sunken)]"
      :class="[touch ? 'h-13' : 'h-12', compact ? 'justify-center' : 'gap-2 px-2']"
      :title="compact ? user.displayName : undefined"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="emit('toggle')"
    >
      <span
        class="grid size-7 shrink-0 place-items-center rounded-full border bg-[var(--c-surface-sunken)] text-2xs font-semibold text-[var(--c-text-secondary)]"
        aria-hidden="true"
      >
        {{ initials }}
      </span>
      <span :class="compact ? 'sr-only' : 'flex min-w-0 flex-1 flex-col leading-tight'">
        <!-- Each cut at its own end, in either language (truncate-name, tokens.css). -->
        <span class="text-sm font-medium"><bdi class="truncate-name">{{ user.displayName }}</bdi></span>
        <!-- An identifier: left to right inside a line that follows the page's direction. -->
        <span v-if="!compact" class="text-xs text-[var(--c-text-muted)]">
          <bdi dir="ltr" class="truncate-name">{{ user.username }}</bdi>
        </span>
      </span>
      <NavIcon v-if="!compact" name="chevrons" :size="16" class="text-[var(--c-text-muted)]" />
    </button>

    <!-- The greatest height: the window less the account row, what is under it, and a margin above. -->
    <div
      v-if="open"
      :id="panelId"
      class="absolute z-50 max-h-[calc(100dvh-4.75rem)] overflow-y-auto overscroll-contain rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-1.5 shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      :class="
        placement === 'beside'
          ? 'start-full bottom-0 ms-5 w-66 ltr:origin-bottom-left rtl:origin-bottom-right'
          : 'inset-x-0 bottom-full mb-1.5 origin-bottom'
      "
    >
      <div class="flex items-center gap-2.5 px-2.5 pt-2 pb-2.5">
        <span
          class="grid size-9 shrink-0 place-items-center rounded-full border bg-[var(--c-surface-sunken)] text-xs font-semibold text-[var(--c-text-secondary)]"
          aria-hidden="true"
        >
          {{ initials }}
        </span>
        <div class="min-w-0 leading-tight">
          <p class="text-sm font-semibold"><bdi class="truncate-name">{{ user.displayName }}</bdi></p>
          <p class="text-xs text-[var(--c-text-muted)]">
            <bdi dir="ltr" class="truncate-name">{{ user.username }}</bdi>
          </p>
          <!-- The role names are data in either script: isolated, or a Latin name takes the Persian
               digits after it into its own left-to-right run ("مجوز Administrator · ۹"). -->
          <p class="mt-1 text-2xs text-[var(--c-text-secondary)]">
            <template v-for="(role, index) in user.roles" :key="role">{{ index > 0 ? t('lists.separator') : '' }}<bdi>{{ role }}</bdi></template>
            <template v-if="user.roles.length === 0">{{ t('userMenu.noRole') }}</template>
            <!-- The space inside: the template drops the one between two elements. -->
            <span class="text-[var(--c-text-muted)]"> · {{ permissions }}</span>
          </p>
        </div>
      </div>

      <div class="mx-1 mb-1.5 border-t" aria-hidden="true" />

      <!-- Each choice is named for a screen reader by its group; the visible label beside the icon
           would only say it twice. -->
      <div role="group" :aria-labelledby="preferencesId" class="px-2.5 pb-1">
        <p
          :id="preferencesId"
          class="flex h-6.5 items-center text-2xs font-semibold tracking-wider text-[var(--c-text-muted)] uppercase"
        >
          {{ t('userMenu.preferences') }}
        </p>

        <p class="flex h-7.5 items-center gap-2.5 text-sm font-medium" aria-hidden="true">
          <ThemeIcon :dark="isDark" />
          {{ t('appearance.theme.label') }}
        </p>
        <SegmentedControl
          block
          :tall="touch"
          :model-value="appearance.theme"
          :options="themes"
          :label="t('appearance.theme.label')"
          @update:model-value="set('theme', $event)"
        />

        <p class="mt-2.5 flex h-7.5 items-center gap-2.5 text-sm font-medium" aria-hidden="true">
          <NavIcon name="languages" :size="16" class="text-[var(--c-text-secondary)]" />
          {{ t('appearance.language.label') }}
        </p>
        <SegmentedControl
          block
          :tall="touch"
          :model-value="appearance.language"
          :options="languages"
          :label="t('appearance.language.label')"
          @update:model-value="set('language', $event)"
        />
      </div>

      <div class="mx-1 my-1.5 border-t" aria-hidden="true" />

      <RouterLink
        to="/profile"
        class="flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium text-[var(--c-text-secondary)] transition-colors hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] focus-visible:-outline-offset-2"
        :class="touch ? 'h-11' : 'h-9'"
        @click="emit('close')"
      >
        <NavIcon name="profile" :size="16" />
        {{ t('userMenu.profile') }}
      </RouterLink>

      <button
        type="button"
        class="flex w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-start text-sm font-medium text-[var(--c-text-secondary)] transition-colors enabled:hover:bg-[var(--c-surface-hover)] enabled:hover:text-[var(--c-text)] focus-visible:-outline-offset-2 disabled:opacity-50"
        :class="touch ? 'h-11' : 'h-9'"
        :disabled="signingOut"
        @click="emit('signOut')"
      >
        <!-- The arrow points out of the door: the other way in Persian. -->
        <NavIcon name="signOut" :size="16" class="rtl:-scale-x-100" />
        {{ signingOut ? t('userMenu.signingOut') : t('userMenu.signOut') }}
      </button>
    </div>
  </div>
</template>
