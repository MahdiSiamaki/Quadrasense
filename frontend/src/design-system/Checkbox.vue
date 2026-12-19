<script setup lang="ts">
import Icon from './Icon.vue'

defineOptions({ inheritAttrs: false })
defineProps<{ label: string; disabled?: boolean }>()
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <label
    class="inline-flex min-h-(--control-h) items-center gap-2 text-base"
    :class="disabled ? 'cursor-not-allowed text-[var(--c-text-muted)]' : 'cursor-pointer'"
  >
    <span class="relative inline-grid size-[1rem] shrink-0 place-items-center">
      <input v-bind="$attrs" v-model="checked" :disabled="disabled" type="checkbox" class="peer absolute size-[1.5rem] cursor-[inherit] opacity-0" />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 rounded-[var(--radius-sm)] border border-[var(--c-control)] bg-[var(--c-surface)] peer-checked:border-[var(--c-accent)] peer-checked:bg-[var(--c-accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--c-accent)] peer-disabled:opacity-50"
      />
      <Icon name="check" :size="12" class="pointer-events-none relative text-[var(--c-accent-text)] opacity-0 peer-checked:opacity-100" />
    </span>
    {{ label }}
  </label>
</template>
