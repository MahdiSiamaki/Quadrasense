<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { EXTRACT_PURPOSES, useIssueExtract, type ExtractPurpose } from '@/api/extracts'
import type { IdentifierKind } from '@/api/identifierExports'
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import Select from '@/design-system/Select.vue'
import TextField from '@/design-system/TextField.vue'

/** An extract leaves the building: what it is for, which letter it answers and who asked are on record before it exists. */
const props = defineProps<{ subject: { kind: IdentifierKind; value: string } | null }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const router = useRouter()

const form = reactive({ purpose: 'complaint' as ExtractPurpose, reference: '', askedBy: '' })
const issue = useIssueExtract()
watch(() => props.subject, (subject) => {
  if (!subject) return
  Object.assign(form, { purpose: 'complaint', reference: '', askedBy: '' })
  issue.reset()
})
const ready = computed(() => form.reference.trim() !== '' && form.askedBy.trim() !== '')
async function submit() {
  if (!props.subject || !ready.value) return
  try {
    const made = await issue.mutateAsync({ ...props.subject, purpose: form.purpose, reference: form.reference.trim(), askedBy: form.askedBy.trim() })
    emit('close')
    await router.push(`/extracts/${made.id}`)
  } catch {
    // Said in the dialog, which stays open.
  }
}
</script>

<template>
  <Modal :open="subject !== null" :title="t('extracts.one')" :description="t('extracts.dialogText')" :busy="issue.isPending.value" @close="emit('close')" @submit="submit">
    <div class="flex flex-col gap-4 text-sm">
      <p v-if="subject" class="tabular text-base font-medium"><IdentifierText :value="subject.value" :kind="subject.kind" /></p>
      <Field v-slot="{ control }" :label="t('extracts.purpose')">
        <Select v-bind="control" v-model="form.purpose" :options="EXTRACT_PURPOSES.map((value) => ({ value, label: t(`extracts.purposes.${value}`) }))" />
      </Field>
      <TextField v-model="form.reference" required :maxlength="80" :label="t('extracts.reference')" :hint="t('extracts.referenceHint')" />
      <TextField v-model="form.askedBy" required :maxlength="120" :label="t('extracts.askedBy')" />
      <Notice v-if="issue.isError.value" tone="danger">{{ (issue.error.value as Error | null)?.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="issue.isPending.value" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :disabled="!ready" :pending="issue.isPending.value">{{ t('extracts.make') }}</Button>
    </template>
  </Modal>
</template>
