<script setup lang="ts">
import { formatFull } from '@/lib/format'
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import TextField from '@/design-system/TextField.vue'

const { t } = useI18n()

/**
 * Names a query for My Queries.
 *
 * Saving keeps the definition, never the rows: a saved query is run again each time it is
 * opened, against the data as it is then, and is checked again against what the person may see.
 * My Queries are private to their owner.
 */
const props = defineProps<{
  open: boolean
  /** The saved query being changed, if the builder holds one. */
  editing: { id: number; name: string; description: string } | null
  /** A suggested name, when saving something new. */
  suggestion: string
  busy: boolean
  error: unknown
}>()

const emit = defineEmits<{
  close: []
  save: [value: { name: string; description: string; asNew: boolean }]
}>()

const name = ref('')
const description = ref('')

watch(
  () => props.open,
  (open) => {
    if (!open) return
    name.value = props.editing?.name ?? props.suggestion
    description.value = props.editing?.description ?? ''
  },
  { immediate: true },
)

const nameProblem = computed(() => {
  const trimmed = name.value.trim()
  if (trimmed.length === 0) return t('dashboard.naming.needed')
  if (trimmed.length > 100) return t('screens.explorer.charactersAtMost100', { v0: formatFull(trimmed.length) })
  return null
})

const serverProblem = computed(() => {
  const error = props.error
  if (!error) return null
  if (error instanceof ApiError) {
    if (error.status === 409) return error.problem?.detail ?? t('screens.explorer.youAlreadyHaveAQueryByThat')
    return error.fieldErrors[0]?.message ?? error.problem?.detail ?? error.problem?.title ?? t('screens.roles.serverResponded', { v0: error.status })
  }
  return t('dashboard.errors.unreachable')
})

function save(asNew: boolean) {
  if (nameProblem.value) return
  emit('save', { name: name.value.trim(), description: description.value.trim(), asNew })
}
</script>

<template>
  <Modal
    :open="open"
    :title="editing ? t('screens.explorer.saveQuery') : t('screens.explorer.saveToMyQueries2')"
    :description="t('screens.explorer.savesTheQueryNotItsResultsIt')"
    :busy="busy"
    @close="emit('close')"
    @submit="save(false)"
  >
    <div class="flex flex-col gap-3">
      <TextField
        v-model="name"
        :label="t('dashboard.naming.name')"
        required
        autofocus
        :error="name.length > 0 ? nameProblem : null"
        :placeholder="t('screens.explorer.eGWeeklySIMCheckGalaxyA01')"
      />

      <div class="flex flex-col gap-1">
        <label for="saved-query-notes" class="text-xs font-medium text-[var(--c-text-secondary)]">
          {{ t('screens.explorer.notes') }}
        </label>
        <textarea dir="auto"
          id="saved-query-notes"
          v-model="description"
          rows="3"
          maxlength="1000"
          class="w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-1.5 text-sm"
          :placeholder="t('dashboard.naming.descriptionHint')"
        />
      </div>

      <p v-if="serverProblem" class="text-xs text-[var(--c-danger-text)]" role="alert">{{ serverProblem }}</p>
    </div>

    <template #actions>
      <Button variant="ghost" :disabled="busy" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button v-if="editing" :disabled="!!nameProblem" :pending="busy" @click="save(true)">{{ t('screens.explorer.saveAsNew') }}</Button>
      <Button type="submit" variant="primary" :disabled="!!nameProblem" :pending="busy">
        {{ editing ? t('screens.explorer.saveChanges') : t('actions.save') }}
      </Button>
    </template>
  </Modal>
</template>
