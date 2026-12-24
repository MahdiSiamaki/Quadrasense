<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useExplainFinding, type ReadingFinding } from '@/api/reading'
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'

/** What was found out about an unusual reading. Kept with the finding and with the name of whoever wrote it. */
const props = defineProps<{ finding: ReadingFinding | null; words: string }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const text = ref('')
const explain = useExplainFinding()
watch(() => props.finding, (finding) => {
  if (!finding) return
  text.value = finding.explained?.text ?? ''
  explain.reset()
})
async function submit() {
  if (!props.finding || text.value.trim().length < 10) return
  try {
    await explain.mutateAsync({ id: props.finding.id, text: text.value.trim() })
    emit('close')
  } catch {
    // Shown under the field.
  }
}
</script>

<template>
  <Modal :open="finding !== null" :title="t('reading.explain')" :description="words" :busy="explain.isPending.value" @close="emit('close')" @submit="submit">
    <Field v-slot="{ control }" :label="t('reading.explanation')" :hint="t('screens.planning.atLeast10Characters')" required>
      <FieldInput v-bind="control" v-model="text" dir="auto" :rows="3" maxlength="500" :placeholder="t('reading.example')" />
    </Field>
    <Notice v-if="explain.isError.value" tone="danger" class="mt-3">{{ (explain.error.value as Error | null)?.message }}</Notice>
    <template #actions>
      <Button variant="ghost" :disabled="explain.isPending.value" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="explain.isPending.value" :disabled="text.trim().length < 10">{{ t('actions.save') }}</Button>
    </template>
  </Modal>
</template>
