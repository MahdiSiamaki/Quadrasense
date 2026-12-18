<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import type { UploadResult } from '@/api/imports'
import { archiveMessage, fileMessage, skippedReason } from './uploadQueue'

const props = defineProps<{ result: UploadResult; index?: number }>()
const { t } = useI18n()
const message = computed(() => {
  const { result, index } = props
  if (result.kind !== 'archive') return fileMessage(result)
  const file = index === undefined ? undefined : result.files[index]
  return file && fileMessage(file)
})
const skipped = computed(() => {
  const { result, index } = props
  return result.kind === 'archive' && index !== undefined ? result.skipped[index - result.files.length] : undefined
})
</script>

<template>
  <I18nT v-if="message" :keypath="message.key" scope="global">
    <template #job><IdentifierText :value="message.job" /></template>
    <template #day><DateText :value="message.day" /></template>
    <template #name><bdi>{{ message.name }}</bdi></template>
    <template #detail><bdi>{{ message.detail }}</bdi></template>
    <template #first><DateText :value="message.dates[0]" /></template>
    <template #last><DateText :value="message.dates[message.dates.length - 1]" /></template>
    <template #dates>
      <template v-for="(day, i) in message.dates" :key="day">
        <template v-if="i">{{ t('lists.separator') }}</template><DateText :value="day" />
      </template>
    </template>
  </I18nT>
  <template v-else-if="skipped">{{ t('screens.imports.leftOut2', { v0: skippedReason(skipped) }) }}</template>
  <template v-else-if="result.kind === 'archive'">{{ archiveMessage(result) }}</template>
</template>
