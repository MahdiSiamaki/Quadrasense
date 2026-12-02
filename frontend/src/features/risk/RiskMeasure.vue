<script setup lang="ts">
import { computed } from 'vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import type { RiskColumn, RiskRow } from '@/api/risk'

/** One measure of a risk row, written the way its column says: a count, a date, a list of tags. */
const props = defineProps<{ value: RiskRow['values'][string] | undefined; type: RiskColumn['type'] }>()

const text = computed(() => {
  const value = props.value
  if (value === null || value === undefined) return '—'
  if (Array.isArray(value)) return value.join(' ')
  if (props.type === 'Number' && typeof value === 'number') return formatFull(value)
  return String(value)
})
</script>

<template>
  <DateText v-if="type === 'Date' && typeof value === 'string'" :value="value" />
  <template v-else>{{ text }}</template>
</template>
