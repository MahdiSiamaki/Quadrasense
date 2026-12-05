<script setup lang="ts">
/**
 * Somebody saved this dashboard after the edit began (ADR-016 §2). Nothing is overwritten: the draft
 * is kept, and the person chooses - take the saved version (their changes are discarded), keep their
 * changes as a copy of their own, or go back to editing.
 */
import { I18nT, useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'

defineProps<{
  open: boolean
  updatedBy: string | null
  updatedAt: string | null
  canCopy: boolean
}>()

const emit = defineEmits<{ close: []; reload: []; copy: [] }>()

const { t } = useI18n()
</script>

<template>
  <Modal :open="open" :title="t('dashboard.conflict.title')" @close="emit('close')">
    <div class="flex flex-col gap-2 text-sm">
      <p>
        <I18nT :keypath="`dashboard.conflict.${updatedBy ? (updatedAt ? 'byAt' : 'by') : updatedAt ? 'at' : 'saved'}`" scope="global">
          <template #who><bdi>{{ updatedBy }}</bdi></template>
          <template #when><DateText v-if="updatedAt" :value="updatedAt" as="datetime" /></template>
        </I18nT>
        {{ t('dashboard.conflict.kept') }}
      </p>
      <ul class="list-disc space-y-1 ps-5 text-xs text-[var(--c-text-secondary)]">
        <I18nT keypath="dashboard.conflict.loadNote" tag="li" scope="global">
          <template #action><strong>{{ t('dashboard.conflict.load') }}</strong></template>
        </I18nT>
        <I18nT v-if="canCopy" keypath="dashboard.conflict.copyNote" tag="li" scope="global">
          <template #action><strong>{{ t('dashboard.conflict.copy') }}</strong></template>
        </I18nT>
        <I18nT keypath="dashboard.conflict.keepNote" tag="li" scope="global">
          <template #action><strong>{{ t('actions.keepEditing') }}</strong></template>
        </I18nT>
      </ul>
    </div>
    <template #actions>
      <Button variant="ghost" autofocus @click="emit('close')">{{ t('actions.keepEditing') }}</Button>
      <Button v-if="canCopy" @click="emit('copy')">{{ t('dashboard.conflict.copy') }}</Button>
      <Button variant="danger" @click="emit('reload')">{{ t('dashboard.conflict.load') }}</Button>
    </template>
  </Modal>
</template>
