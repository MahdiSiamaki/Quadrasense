<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
/**
 * Deletes a dashboard - only the arrangement. Typing its name is the confirmation: a delete cannot
 * be undone, and a dashboard shared with others disappears for them too. No data is touched.
 *
 * A destructive confirmation does not submit on Enter (16-ui, Dialogs): the button is the only way.
 */
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import { problemText } from './apiProblem'

const props = defineProps<{ open: boolean; name: string; shared: boolean; busy: boolean; error: unknown }>()
const emit = defineEmits<{ close: []; confirm: [] }>()

const { t } = useI18n()
const typed = ref('')
watch(
  () => props.open,
  (open) => {
    if (open) typed.value = ''
  },
)

const matches = computed(() => typed.value.trim() === props.name.trim())
const serverProblem = computed(() => problemText(props.error))
</script>

<template>
  <Modal :open="open" :title="t('dashboard.remove.title')" size="sm" :busy="busy" @close="emit('close')">
    <div class="flex flex-col gap-3 text-sm">
      <I18nT keypath="dashboard.remove.what" tag="p" scope="global">
        <template #name><strong><bdi>{{ name }}</bdi></strong></template>
      </I18nT>
      <p v-if="shared" class="text-xs text-[var(--c-warning-text)]">{{ t('dashboard.remove.shared') }}</p>
      <TextField v-model="typed" :label="t('dashboard.remove.type', { name })" autocomplete="off" />
      <Notice v-if="serverProblem" tone="danger"><bdi>{{ serverProblem }}</bdi></Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="busy" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button variant="danger" :disabled="!matches" :pending="busy" @click="emit('confirm')">{{ t('dashboard.remove.title') }}</Button>
    </template>
  </Modal>
</template>
