<script setup lang="ts">
import Icon from './Icon.vue'

/**
 * Proposals 8 and 9: the one way a table's row opens. This button is for the keyboard and a screen reader. A click anywhere
 * else on the row does the same, except on a link or a button, or when it ends a selection of text.
 */
defineProps<{ open: boolean; label: string }>()
</script>

<script lang="ts">
/** Whether a click on a row asks to open it. */
export const opensRow = (event: MouseEvent): boolean =>
  !(event.target as HTMLElement).closest('a, button, input, select, label') && !getSelection()?.toString()
</script>

<template>
  <button type="button" class="grid size-7 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-sunken)]" :aria-label="label" :aria-expanded="open">
    <Icon name="next" :size="15" class="motion-safe:transition-transform motion-safe:duration-(--duration-popover)" :class="open ? 'rotate-90' : 'rtl:-scale-x-100'" />
  </button>
</template>
