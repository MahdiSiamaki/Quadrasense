<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError } from '@/api/client'
import { NOTE_LENGTH, useNoteActions, useNotes, type ChartNote } from '@/api/notes'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateInput from '@/design-system/DateInput.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { today } from '@/lib/calendars'
import { noteWords } from '@/lib/chart-notes'

/**
 * The notes on the days of the charts (NF-17): what they say, one more, and one's own taken away.
 *
 * One list for everybody. A note says what happened on a day, for the person who asks in March why the
 * line bent in November, so it is short and it is signed.
 */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { can } = useAuth()

const notes = useNotes({ enabled: () => props.open })
const { add, remove } = useNoteActions()
const list = computed(() => [...(notes.data.value ?? [])].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id)))
const mayWrite = computed(() => can(Permission.NoteWrite))

const day = ref('')
const text = ref('')
const removing = ref<number | null>(null)
const ready = computed(() => !!day.value && text.value.trim().length >= 3)
watch(() => props.open, (open) => {
  if (!open) return
  day.value = ''
  text.value = ''
  removing.value = null
  add.reset()
  remove.reset()
})

const failure = computed(() => {
  const error = add.error.value ?? remove.error.value
  if (!error) return null
  return error instanceof ApiError ? (error.problem?.detail ?? error.message) : t('notes.failed')
})

async function submit() {
  if (!mayWrite.value || !ready.value) return
  try {
    await add.mutateAsync({ day: day.value, text: text.value.trim() })
    day.value = ''
    text.value = ''
  } catch {
    // Said above the list; what was written stays.
  }
}
async function take(note: ChartNote) {
  if (removing.value !== note.id) {
    removing.value = note.id
    return
  }
  await remove.mutateAsync(note.id).catch(() => undefined)
  removing.value = null
}
</script>

<template>
  <Modal
    :open="open" :title="t('notes.title')" :description="t('notes.description')" size="md"
    :busy="add.isPending.value" @close="emit('close')" @submit="submit"
  >
    <div v-if="mayWrite" class="flex flex-wrap items-end gap-3 border-b pb-4">
      <Field v-slot="{ control }" :label="t('notes.day')" class="w-44">
        <DateInput v-bind="control" v-model="day" :max="today()" />
      </Field>
      <Field v-slot="{ control }" :label="t('notes.text')" class="min-w-[14rem] flex-1">
        <FieldInput v-bind="control" v-model="text" dir="auto" :maxlength="NOTE_LENGTH" :placeholder="t('notes.example')" />
      </Field>
      <Button type="submit" variant="primary" :pending="add.isPending.value" :disabled="!ready">{{ t('notes.add') }}</Button>
    </div>
    <Notice v-if="failure" tone="danger" class="mt-3">{{ failure }}</Notice>

    <AsyncBoundary
      :is-loading="notes.isPending.value" :is-error="notes.isError.value" :error="notes.error.value"
      min-height="8rem" @retry="notes.refetch()"
    >
      <p v-if="!list.length" class="py-8 text-center text-sm text-[var(--c-text-secondary)]">{{ t('notes.none') }}</p>
      <ul v-else class="divide-y">
        <li v-for="note in list" :key="note.id" class="flex items-start gap-4 py-2.5">
          <span class="tabular w-28 shrink-0 text-xs leading-[1.5rem] text-[var(--c-text-secondary)]"><DateText :value="note.day" /></span>
          <span class="min-w-0 flex-1">
            <bdi class="block text-sm text-pretty wrap-anywhere">{{ noteWords(note) }}</bdi>
            <span class="block text-xs text-[var(--c-text-muted)]"><bdi>{{ note.author ?? t('notes.byProduct') }}</bdi></span>
          </span>
          <Button
            v-if="note.mine && mayWrite" size="sm" :variant="removing === note.id ? 'danger' : 'ghost'"
            :pending="remove.isPending.value && removing === note.id" @click="take(note)"
          >{{ t(removing === note.id ? 'notes.removeSure' : 'actions.remove') }}</Button>
        </li>
      </ul>
    </AsyncBoundary>

    <template #actions>
      <Button variant="ghost" @click="emit('close')">{{ t('common.close') }}</Button>
    </template>
  </Modal>
</template>
