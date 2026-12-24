<script setup lang="ts">
import type { CaseOutcome, CaseStatus } from '@/api/cases'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { statusText, statusTone } from './words'

defineProps<{ status: CaseStatus; outcome: CaseOutcome | null }>()
</script>

<template>
  <StatusBadge :tone="statusTone(status, outcome)" compact>{{ statusText(status, outcome) }}</StatusBadge>
</template>
