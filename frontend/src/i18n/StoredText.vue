<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { storedSentence, type Source } from './stored'
import { serviceText } from './service'

const props = defineProps<{ source: Source; text: string; nested?: boolean }>()
const { locale } = useI18n()
const sentence = computed(() => locale.value === 'fa' ? storedSentence(props.source, props.text) : null)
</script>

<template>
  <I18nT v-if="sentence" :keypath="sentence.key" scope="global">
    <template v-for="field in sentence.parts" #[field.name]>
      <DateText v-if="field.kind === 'time'" :value="field.value" as="datetime" />
      <DateText v-else-if="field.kind === 'day'" :value="field.value" />
      <IdentifierText v-else-if="field.kind === 'id'" :value="field.value" />
      <StoredText v-else-if="source === 'import' && field.name === 'detail' && !nested" source="import" :text="field.value" nested />
      <bdi v-else>{{ field.name === 'detail' ? serviceText(field.value) : field.value }}</bdi>
    </template>
  </I18nT>
  <bdi v-else>{{ source === 'import' ? serviceText(text) : text }}</bdi>
</template>
