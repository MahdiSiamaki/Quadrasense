<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Button from './Button.vue'
import Icon from './Icon.vue'

defineEmits<{ retry: [] }>()
const { t } = useI18n()
</script>

<template>
  <div role="alert" class="flex h-full flex-col items-center justify-center gap-2 py-8 text-center">
    <Icon name="warning" :size="20" class="text-[var(--c-danger-text)]" />
    <p class="text-sm">{{ t('dashboard.card.broken') }}</p>
    <Button size="sm" @click="$emit('retry')">{{ t('states.tryAgain') }}</Button>
  </div>
</template>
