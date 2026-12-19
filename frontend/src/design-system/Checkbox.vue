<script setup lang="ts">
import type { StyleValue } from 'vue'
import Icon from './Icon.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ label?: string; disabled?: boolean; indeterminate?: boolean; card?: boolean; class?: string; style?: StyleValue }>()
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <label
    class="min-h-(--control-h) text-base"
    :style="props.style"
    :class="[
      card ? 'flex items-start gap-2.5' : 'inline-flex items-center gap-2',
      disabled ? 'cursor-not-allowed text-[var(--c-text-muted)]' : 'cursor-pointer',
      props.class,
    ]"
  >
    <span :class="{ 'mt-0.5': card }" class="relative inline-grid size-[1rem] shrink-0 place-items-center">
      <input v-bind="$attrs" v-model="checked" :indeterminate="indeterminate" :disabled="disabled" type="checkbox" class="peer absolute size-[1.5rem] cursor-[inherit] opacity-0" />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 rounded-[var(--radius-sm)] border border-[var(--c-control)] bg-[var(--c-surface)] peer-checked:border-[var(--c-accent)] peer-checked:bg-[var(--c-accent)] peer-indeterminate:bg-[var(--c-accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--c-accent)] peer-disabled:opacity-50"
      />
      <span v-if="indeterminate" aria-hidden="true" class="pointer-events-none relative h-0.5 w-2.5 bg-[var(--c-accent-text)]" />
      <Icon v-else name="check" :size="12" class="pointer-events-none relative text-[var(--c-accent-text)] opacity-0 peer-checked:opacity-100" />
    </span>
    <slot>{{ label }}</slot>
  </label>
</template>
