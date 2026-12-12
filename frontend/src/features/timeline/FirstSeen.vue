<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'

const { t } = useI18n()

/** When the feed first named something: a day, or the initial dump's window when that is all that is known. */
defineProps<{ date: string | null; inDump: boolean; dumpFrom: string; dumpTo: string }>()
</script>

<template>
  <span v-if="inDump">{{ t('screens.timeline.inTheInitialDump') }}<DateText :value="dumpFrom" :to="dumpTo" />)</span>
  <DateText v-else :value="date" />
</template>
