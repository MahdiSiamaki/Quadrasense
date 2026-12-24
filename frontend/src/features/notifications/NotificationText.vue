<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import type { Notification } from '@/api/notifications'
import { checkLabel } from '@/api/quality'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'

/** What happened, in one sentence of the reader's language. */
const props = defineProps<{ item: Notification }>()
const { t } = useI18n()

const facts = computed(() => props.item.facts)
const message = computed(() => {
  const { kind } = props.item
  if (kind === 'exportDecided' && facts.value.decision === 'rejected') return 'notifications.text.exportRejected'
  // Nothing to compare with yet, and no backup to name.
  if (kind === 'riskReady' && (facts.value.n ?? null) === null) return 'notifications.text.riskReadyAlone'
  if (kind === 'backupOverdue' && !facts.value.day) return 'notifications.text.backupNever'
  return `notifications.text.${kind}`
})
const checks = computed(() => (facts.value.checks ?? []).map(checkLabel).join(t('lists.separator')))
</script>

<template>
  <I18nT :keypath="message" scope="global" :plural="facts.n ?? 1">
    <template #day><DateText :value="facts.day ?? null" /></template>
    <template #n>{{ formatFull(facts.n ?? 0) }}</template>
    <template #file><bdi class="wrap-anywhere">{{ facts.file }}</bdi></template>
    <template #person><bdi>{{ facts.person }}</bdi></template>
    <template #checks>{{ checks }}</template>
  </I18nT>
</template>
