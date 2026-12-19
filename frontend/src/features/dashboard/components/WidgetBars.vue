<script setup lang="ts">
import { inject } from 'vue'
import BarChart from '@/design-system/BarChart.vue'
import { BAR_LIMIT } from '../composables/wholeRows'

defineOptions({ inheritAttrs: false })
defineProps<{ data: Array<{ key: string; count: number; percent: number }> }>()
defineEmits<{ select: [key: string] }>()
const limit = inject(BAR_LIMIT, null)
</script>

<template>
  <div :data-bars="data.length">
    <BarChart v-bind="$attrs" @select="$emit('select', $event)" :data="limit == null ? data : data.slice(0, limit)" />
  </div>
</template>
