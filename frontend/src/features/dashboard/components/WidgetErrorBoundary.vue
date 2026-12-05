<script setup lang="ts">
/**
 * One broken widget never blanks the dashboard (ADR-016 §6). An error thrown while drawing a widget
 * stops here: the card says so and offers to try again, and every other card keeps working.
 */
import { onErrorCaptured, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'

const { t } = useI18n()
const failed = ref<string | null>(null)
const attempt = ref(0)

onErrorCaptured((error) => {
  failed.value = error instanceof Error ? error.message : String(error)
  console.error('A dashboard widget failed to draw:', error)
  return false
})

function retry() {
  failed.value = null
  attempt.value += 1
}
</script>

<template>
  <div v-if="failed" role="alert" class="flex h-full flex-col items-start justify-center gap-2 text-sm">
    <p class="font-medium">{{ t('dashboard.card.broken') }}</p>
    <p class="text-xs text-[var(--c-text-muted)]">{{ t('dashboard.card.brokenNote') }}</p>
    <Button size="sm" @click="retry">{{ t('states.tryAgain') }}</Button>
  </div>
  <div v-else :key="attempt" class="h-full min-h-0">
    <slot />
  </div>
</template>
