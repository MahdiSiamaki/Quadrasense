<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from './Icon.vue'

defineProps<{ id?: string; placeholder?: string; label?: string }>()
const value = defineModel<string>({ required: true })
const { t } = useI18n()
const input = ref<HTMLInputElement | null>(null)
function clear() {
  value.value = ''
  input.value?.focus()
}
/** Escape empties the field first. Only an empty one lets the panel or the dialog around it close. */
function escape(event: KeyboardEvent) {
  if (!value.value) return
  event.preventDefault()
  clear()
}
</script>

<template>
  <span class="relative flex min-w-0">
    <Icon name="search" :size="15" class="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-[var(--c-text-muted)]" />
    <input :id="id" ref="input" v-model="value" type="text" role="searchbox" :aria-label="label" :placeholder="placeholder" class="control w-full ps-8 pe-8" autocomplete="off" @keydown.esc="escape" />
    <button v-if="value" type="button" class="absolute end-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-[var(--radius-sm)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :aria-label="t('actions.clearSearch')" @click="clear">
      <Icon name="close" :size="14" />
    </button>
  </span>
</template>
