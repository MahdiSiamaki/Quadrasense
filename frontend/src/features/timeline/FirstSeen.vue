<script setup lang="ts">
import DateText from '@/design-system/DateText.vue'

/** When the feed first named something: a day, or the initial dump's window when that is all that is known. */
defineProps<{ date: string | null; inDump: boolean; dumpFrom: string; dumpTo: string }>()
</script>

<template>
  <span v-if="inDump">In the initial dump (<DateText :value="dumpFrom" :to="dumpTo" />)</span>
  <DateText v-else :value="date" />
</template>
