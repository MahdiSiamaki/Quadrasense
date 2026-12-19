<script setup lang="ts">
import CardFailure from '@/design-system/CardFailure.vue'
/**
 * One broken widget never blanks the dashboard (ADR-016 §6). An error thrown while drawing a widget
 * stops here: the card says so and offers to try again, and every other card keeps working.
 */
import { onErrorCaptured, provide, ref } from 'vue'
provide('dashboard-card', true)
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
  <CardFailure v-if="failed" @retry="retry" />
  <div v-else :key="attempt" class="h-full min-h-0">
    <slot />
  </div>
</template>
