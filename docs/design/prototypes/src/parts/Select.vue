<script setup lang="ts">
import Icon from './Icon.vue'

/** The browser's own list, so the keyboard, a phone and a screen reader know it, in the one look and height. */
defineProps<{ id?: string; options: Array<{ value: string; label: string }>; label?: string; disabled?: boolean; autofocus?: boolean }>()
const value = defineModel<string>({ required: true })
</script>

<template>
  <span class="relative flex min-w-0">
    <select :id="id" v-model="value" :aria-label="label" :disabled="disabled" :autofocus="autofocus" class="control w-full cursor-pointer appearance-none truncate pe-8">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <Icon name="down" :size="14" class="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-[var(--c-text-secondary)]" />
  </span>
</template>
