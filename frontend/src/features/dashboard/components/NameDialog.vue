<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
/**
 * Names a dashboard: new, from a template, a copy, a rename. One dialog for all of them, so the
 * rules a name follows - 1 to 100 characters, one per owner whatever the case - are said in one
 * place, the same way every time.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'
import { formatFull } from '@/lib/format'
import { problemText } from './apiProblem'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    initialName: string
    initialDescription?: string
    submitLabel: string
    busy: boolean
    error: unknown
    maxName?: number
    maxDescription?: number
    /** Things the person should know before confirming, e.g. widgets left out of a template copy. */
    notes?: string[]
    /** Whether the description is asked for: only where it is saved (a duplicate keeps the original's). */
    withDescription?: boolean
  }>(),
  { description: undefined, initialDescription: '', maxName: 100, maxDescription: 1000, notes: () => [], withDescription: true },
)

const emit = defineEmits<{ close: []; submit: [value: { name: string; description: string }] }>()

const { t } = useI18n()
const name = ref('')
const text = ref('')

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = props.initialName
    text.value = props.initialDescription
  },
  { immediate: true },
)

const nameProblem = computed(() => {
  const trimmed = name.value.trim()
  if (trimmed.length === 0) return t('dashboard.naming.needed')
  return tooLong(trimmed, props.maxName)
})

const textProblem = computed(() => tooLong(text.value, props.maxDescription))

function tooLong(value: string, max: number) {
  return value.length > max ? t('dashboard.naming.tooLong', { n: formatFull(value.length), max: formatFull(max) }) : null
}

const serverProblem = computed(() => problemText(props.error))

function submit() {
  if (nameProblem.value || textProblem.value || props.busy) return
  emit('submit', { name: name.value.trim(), description: text.value.trim() })
}
</script>

<template>
  <Modal :open="open" :title="title" :description="description" :busy="busy" @close="emit('close')" @submit="submit">
    <div class="flex flex-col gap-3">
      <TextField v-model="name" :label="t('dashboard.naming.name')" required autofocus :error="name.length > 0 ? nameProblem : null" />

      <div v-if="withDescription" class="flex flex-col gap-1">
        <Field :label="t('dashboard.naming.description')" control-id="dashboard-description">
          <FieldInput
            id="dashboard-description"
            v-model="text"
            :rows="3"
            :dir="text ? 'auto' : undefined"
            :maxlength="maxDescription"
            :placeholder="t('dashboard.naming.descriptionHint')"
          />
        </Field>
        <p v-if="textProblem" class="text-xs text-[var(--c-danger-text)]">{{ textProblem }}</p>
      </div>

      <ul v-if="notes.length" class="space-y-1 rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2 text-xs text-[var(--c-text-secondary)]">
        <li v-for="note in notes" :key="note">{{ note }}</li>
      </ul>

      <Notice v-if="serverProblem" tone="danger"><bdi>{{ serverProblem }}</bdi></Notice>
    </div>

    <template #actions>
      <Button variant="ghost" :disabled="busy" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :disabled="!!nameProblem || !!textProblem" :pending="busy">{{ submitLabel }}</Button>
    </template>
  </Modal>
</template>
