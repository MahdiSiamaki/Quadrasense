<script setup lang="ts">
import { computed } from 'vue'

/**
 * The shape of a few figures over time, the size of a word. No axis: the figure beside it is the value, and `label` says the
 * rest to whoever cannot see the line. Time runs left to right in both languages, as on every chart here.
 */
const props = defineProps<{ values: number[]; label: string }>()
const W = 96
const H = 24
const points = computed(() => {
  const low = Math.min(...props.values)
  // A line that hardly moves is drawn flat: 2% of its height is the least that counts as a slope.
  const span = Math.max(Math.max(...props.values) - low, Math.abs(low) * 0.02, 1e-9)
  const step = (W - 6) / Math.max(1, props.values.length - 1)
  return props.values.map((v, i) => [3 + i * step, H - 4 - ((v - low) / span) * (H - 8)] as const)
})
const last = computed(() => points.value.at(-1))
</script>

<template>
  <svg v-if="values.length > 1" role="img" :aria-label="label" :width="W" :height="H" :viewBox="`0 0 ${W} ${H}`" class="shrink-0">
    <title>{{ label }}</title>
    <polyline :points="points.map((p) => p.join(',')).join(' ')" fill="none" stroke="var(--c-accent)" stroke-width="1.5" stroke-linejoin="round" />
    <circle v-if="last" :cx="last[0]" :cy="last[1]" r="2.25" fill="var(--c-accent)" />
  </svg>
</template>
