<script setup lang="ts">
import Icon, { type IconName } from './Icon.vue'

withDefaults(defineProps<{
  icon: IconName
  label: string
  size?: 24 | 28 | 32
  iconSize?: number
  disabled?: boolean
  pending?: boolean
}>(), { size: 32 })
const sizes = { 24: 'size-[1.5rem]', 28: 'size-[1.75rem]', 32: 'size-[2rem]' }
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :aria-busy="pending || undefined"
    :disabled="disabled || pending"
    :class="sizes[size]"
    class="inline-grid shrink-0 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] transition-transform duration-(--duration-press) enabled:hover:bg-[var(--c-surface-hover)] motion-safe:enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
  >
    <Icon :name="pending ? 'refresh' : icon" :size="iconSize" :class="{ 'motion-safe:animate-spin': pending }" />
  </button>
</template>
