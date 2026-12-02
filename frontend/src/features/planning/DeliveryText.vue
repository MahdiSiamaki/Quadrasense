<script setup lang="ts">
import DateText from '@/design-system/DateText.vue'
import { formatSequence } from '@/lib/format'

/** A delivery, named by the day it describes - "Feb 28" - or by its number while the source has given no date. */
defineProps<{ sequence: number; date: string | null }>()
</script>

<template>
  <DateText v-if="date" :value="date" as="short" />
  <bdi v-else>{{ formatSequence(sequence, null) }}</bdi>
</template>
