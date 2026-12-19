<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

defineOptions({ inheritAttrs: false })
defineProps<{ disabled?: boolean; outerClass?: string }>()
const emit = defineEmits<{ clear: [] }>()
const value = defineModel<string>({ required: true })
const input = ref<HTMLInputElement>()
const { t } = useI18n()

defineExpose({ focus: () => input.value?.focus() })

function clear() {
  value.value = ''
  emit('clear')
  input.value?.focus()
}

function escape(event: KeyboardEvent) {
  if (event.isComposing || !value.value) return
  event.preventDefault()
  event.stopPropagation()
  clear()
}
</script>

<template>
  <span class="relative flex min-w-0" :class="outerClass">
    <Icon name="search" :size="15" class="pointer-events-none absolute start-[0.625rem] top-1/2 -translate-y-1/2 text-[var(--c-text-muted)]" />
    <input
      v-bind="$attrs"
      ref="input"
      v-model="value"
      role="searchbox"
      type="text"
      :disabled="disabled"
      autocomplete="off"
      class="control w-full px-[2rem]"
      @keydown.esc="escape"
    />
    <IconButton
      v-if="value"
      icon="close"
      :size="24"
      :icon-size="14"
      :label="t('actions.clearSearch')"
      :disabled="disabled"
      class="absolute end-[0.25rem] top-1/2 -translate-y-1/2"
      @mousedown.prevent
      @click="clear"
    />
  </span>
</template>
