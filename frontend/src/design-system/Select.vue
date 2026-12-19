<script setup lang="ts" generic="T extends string | number | boolean | null | undefined">
import Icon from './Icon.vue'

defineOptions({ inheritAttrs: false })
defineProps<{ outerClass?: string; options?: readonly { value: T; label: string; disabled?: boolean }[]; size?: 'sm' | 'md' }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <span class="relative flex min-w-0 max-w-full" :class="outerClass">
    <select
      v-bind="$attrs"
      v-model="value"
      class="control w-full cursor-pointer appearance-none truncate-name pe-[2rem]"
      :data-size="size"
    >
      <slot>
        <option v-for="option in options" :key="String(option.value)" :value="option.value" :disabled="option.disabled">
          {{ option.label }}
        </option>
      </slot>
    </select>
    <Icon name="down" :size="14" class="pointer-events-none absolute end-[0.625rem] top-1/2 -translate-y-1/2 text-[var(--c-text-secondary)]" />
  </span>
</template>
