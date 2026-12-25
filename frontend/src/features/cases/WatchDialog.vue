<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWatches, useWatchIdentifier, type CaseSubject } from '@/api/cases'
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'

/** Watching an identifier needs a reason and has an end: nobody is followed for no reason, or for ever. */
const props = defineProps<{ subject: CaseSubject | null }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const reason = ref('')
const days = ref<'30' | '60' | '90'>('30')
const watches = useWatches(() => props.subject !== null)
const start = useWatchIdentifier()
watch(() => props.subject, (subject) => {
  if (!subject) return
  reason.value = ''
  days.value = '30'
  start.reset()
})
const DAYS = computed(() => (['30', '60', '90'] as const).map((value) => ({ value, label: t('watch.days', { n: formatFull(Number(value)) }, Number(value)) })))
const mine = computed(() => watches.data.value?.watches.filter((w) => w.mine).length ?? 0)
const full = computed(() => watches.data.value !== undefined && mine.value >= watches.data.value.most)

async function submit() {
  if (!props.subject) return
  try {
    await start.mutateAsync({ subject: props.subject, reason: reason.value.trim(), days: Number(days.value) })
    emit('close')
  } catch {
    // Said in the dialog, which stays open.
  }
}
</script>

<template>
  <Modal
    :open="subject !== null" :title="t('watch.title')" :description="t('watch.description')" :busy="start.isPending.value"
    @close="emit('close')" @submit="submit"
  >
    <div class="flex flex-col gap-4 text-sm">
      <p v-if="subject" class="tabular text-base font-medium"><IdentifierText :value="subject.value" :kind="subject.kind" /></p>
      <Field v-slot="{ control }" :label="t('watch.why')" :hint="t('screens.planning.atLeast10Characters')" required>
        <FieldInput v-bind="control" v-model="reason" dir="auto" :rows="2" maxlength="500" :placeholder="t('watch.example')" />
      </Field>
      <Field group :label="t('watch.until')">
        <SegmentedControl v-model="days" class="w-fit" :options="DAYS" :label="t('watch.until')" />
      </Field>
      <p v-if="watches.data.value" class="text-xs" :class="full ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-text-secondary)]'">
        {{ t(full ? 'watch.full' : 'watch.room', { n: formatFull(mine), most: formatFull(watches.data.value.most) }) }}
      </p>
      <Notice v-if="start.isError.value" tone="danger">{{ (start.error.value as Error | null)?.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="start.isPending.value" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="start.isPending.value" :disabled="reason.trim().length < 10 || full">{{ t('watch.start') }}</Button>
    </template>
  </Modal>
</template>
