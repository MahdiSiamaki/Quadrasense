<script setup lang="ts">
import { I18nT } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'

/** When the feed first named something: a day, or the initial dump's window when that is all that is known. */
defineProps<{ date: string | null; inDump: boolean; dumpFrom: string; dumpTo: string }>()
</script>

<template>
  <span v-if="inDump">
  <I18nT keypath="screens.timeline.dumpWindow" scope="global">
    <template #window><DateText :value="dumpFrom" :to="dumpTo" /></template>
  </I18nT>
</span>
  <DateText v-else :value="date" />
</template>
