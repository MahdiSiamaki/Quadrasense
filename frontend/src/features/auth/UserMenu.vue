<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { CurrentUser } from '@/api/auth'
import NavIcon from '@/design-system/NavIcon.vue'

/**
 * The account menu, at the foot of the sidebar (ADR-034).
 *
 * Shows the roles rather than only the name. On a system where what you can see depends entirely
 * on your role, "signed in as Ada Analyst · Analyst" answers a question people otherwise ask
 * support: why can I not see the Imports tab.
 *
 * Built from a button and a positioned panel rather than a library popover: a disclosure, not a
 * role="menu". Two links and a button need no arrow keys, and a menu role promises them - it did,
 * and kept none of the promise. What a disclosure owes is all here: `aria-expanded` and
 * `aria-controls`, Escape and outside-click to close, focus back on the button when Escape closes
 * it (the panel's items are removed with it, and focus fell to the page), and closing when focus
 * moves on past the last item.
 *
 * It opens upward out of its own corner (150ms, opacity and a 3% scale) - beside the rail when the sidebar
 * is collapsed - and closes at once: the reader asked for it and is watching it arrive; when it closes
 * they are not.
 */
const props = defineProps<{
  user: CurrentUser
  open: boolean
  signingOut?: boolean
  /** The sidebar is collapsed to its rail: the avatar alone, the name still read to a screen reader. */
  compact?: boolean
}>()

const emit = defineEmits<{ toggle: []; close: []; signOut: [] }>()

const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const panelId = useId()
const { t } = useI18n()

const initials = computed(() =>
  props.user.displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || props.user.username.slice(0, 2).toUpperCase(),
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
    <button
      ref="trigger"
      type="button"
      class="flex w-full items-center gap-2.5 rounded-[var(--radius-md)] p-1.5 text-start hover:bg-[var(--c-surface-hover)]"
      :class="compact ? 'justify-center' : ''"
      :title="compact ? user.displayName : undefined"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="emit('toggle')"
    >
      <span
        class="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--c-surface-sunken)] text-2xs font-semibold text-[var(--c-text-secondary)]"
        aria-hidden="true"
      >
        {{ initials }}
      </span>
      <span :class="compact ? 'sr-only' : 'flex min-w-0 flex-1 flex-col leading-tight'">
        <span class="truncate text-sm font-medium">{{ user.displayName }}</span>
        <span v-if="!compact" class="truncate text-xs text-[var(--c-text-muted)]" dir="ltr">{{ user.username }}</span>
      </span>
      <NavIcon v-if="!compact" name="chevrons" :size="16" class="text-[var(--c-text-muted)]" />
    </button>

    <div
      v-if="open"
      :id="panelId"
      class="absolute z-50 w-60 overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)] shadow-[var(--shadow-md)] ltr:origin-bottom-left rtl:origin-bottom-right transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
      :class="compact ? 'bottom-0 start-full ms-2' : 'bottom-full start-0 mb-1.5'"
    >
      <div class="border-b px-3 py-2.5">
        <p class="truncate text-sm font-medium">{{ user.displayName }}</p>
        <p class="truncate text-xs text-[var(--c-text-muted)]">
          {{ user.username }}
        </p>
        <p class="mt-1 text-2xs text-[var(--c-text-secondary)]">
          {{ user.roles.length ? user.roles.join(', ') : t('userMenu.noRole') }}
          <span class="text-[var(--c-text-muted)]">
            · {{ t('userMenu.permissions', user.permissions.length) }}
          </span>
        </p>
      </div>

      <RouterLink
        to="/profile"
        class="block rounded-none px-3 py-2 text-sm hover:bg-[var(--c-surface-hover)] focus-visible:-outline-offset-2"
        @click="emit('close')"
      >
        {{ t('userMenu.profile') }}
      </RouterLink>

      <button
        type="button"
        class="w-full rounded-none px-3 py-2 text-start text-sm text-[var(--c-danger-text)] enabled:hover:bg-[var(--c-surface-hover)] focus-visible:-outline-offset-2 disabled:opacity-50"
        :disabled="signingOut"
        @click="emit('signOut')"
      >
        {{ signingOut ? t('userMenu.signingOut') : t('userMenu.signOut') }}
      </button>
    </div>
  </div>
</template>
