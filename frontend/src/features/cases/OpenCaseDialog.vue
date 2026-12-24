<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useCasePeople, useOpenCase, type CaseOrigin, type CaseSubject } from '@/api/cases'
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import Select from '@/design-system/Select.vue'
import TextField from '@/design-system/TextField.vue'
import { formatFull } from '@/lib/format'
import { caseTitle } from './words'

/**
 * Opens a case from wherever its reason was seen: a risk row, an identifier in Explorer, a flagged day, a machine SIM.
 *
 * One dialog for all of them. It sends only where the case comes from; the server reads the figures itself and keeps them
 * as they are today, so what a case rests on never comes from a browser.
 */
const props = defineProps<{ origin: CaseOrigin | null; subjects: CaseSubject[] }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const router = useRouter()

const name = ref('')
const note = ref('')
const assignee = ref<number | null>(null)
const people = useCasePeople(() => props.origin !== null)
const open = useOpenCase()

watch(() => props.origin, (origin) => {
  if (!origin) return
  name.value = note.value = ''
  assignee.value = null
  open.reset()
})

const why = computed(() => {
  const from = props.origin
  if (!from) return ''
  return caseTitle({ title: null, from: { source: from.source, code: 'rule' in from ? from.rule : 'check' in from ? from.check : 'imeiClass' in from ? from.imeiClass : null } })
})

async function submit() {
  if (!props.origin) return
  try {
    const made = await open.mutateAsync({
      origin: props.origin, subjects: props.subjects, title: name.value.trim() || null, note: note.value.trim() || null, assigneeId: assignee.value,
    })
    emit('close')
    await router.push(`/cases/${made.id}`)
  } catch {
    // Said in the dialog, which stays open.
  }
}
</script>

<template>
  <Modal
    :open="origin !== null" :title="t('cases.open.title')" :description="t('cases.open.description')" :busy="open.isPending.value"
    @close="emit('close')" @submit="submit"
  >
    <div class="flex flex-col gap-4 text-sm">
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
        <template v-if="subjects.length">
          <dt class="text-[var(--c-text-muted)]">{{ t('cases.open.about') }}</dt>
          <dd class="tabular">
            <IdentifierText :value="subjects[0]!.value" :kind="subjects[0]!.kind" />
            <template v-if="subjects.length > 1">{{ ' ' }}{{ t('cases.more', { n: formatFull(subjects.length - 1) }) }}</template>
          </dd>
        </template>
        <dt class="text-[var(--c-text-muted)]">{{ t('cases.open.why') }}</dt>
        <dd>{{ why }}</dd>
      </dl>
      <TextField v-model="name" :label="t('cases.open.name')" :hint="t('cases.open.nameHint')" :optional-note="t('cases.open.optional')" :maxlength="120" />
      <Field v-slot="{ control }" :label="t('cases.open.note')" :optional-note="t('cases.open.optional')">
        <FieldInput v-bind="control" v-model="note" dir="auto" :rows="3" maxlength="2000" :placeholder="t('cases.open.noteExample')" />
      </Field>
      <Field v-slot="{ control }" :label="t('cases.open.who')">
        <Select v-bind="control" v-model="assignee">
          <option :value="null">{{ t('cases.nobody') }}</option>
          <option v-for="person in people.data.value?.people ?? []" :key="person.id" :value="person.id">{{ person.name }}</option>
        </Select>
      </Field>
      <Notice v-if="open.isError.value" tone="danger">{{ (open.error.value as Error | null)?.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="open.isPending.value" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="open.isPending.value">{{ t('cases.open.submit') }}</Button>
    </template>
  </Modal>
</template>
