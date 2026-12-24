<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { ApiError } from '@/api/client'
import type { HoldMeasure, ImportHold } from '@/api/imports'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { formatFull, formatPercent } from '@/lib/format'
import { useImportActions } from './useImportQueries'

/**
 * A file stopped at the gate (NF-20): what is unusual about it, beside what is usual, and the two
 * answers. Nothing of it is written while it waits, so either answer is safe to take later.
 *
 * Both answers ask why: the reason is what somebody will look for when the day is read months on.
 */
const props = defineProps<{ jobId: number; hold: ImportHold }>()
const { t } = useI18n()
const { can } = useAuth()
const { decide } = useImportActions()

const asking = ref<'release' | 'refuse' | null>(null)
const reason = ref('')
const waiting = computed(() => props.hold.decision === null)
const mayDecide = computed(() => can(Permission.ImportReprocess))

const value = (m: HoldMeasure, n: number) => (m.measure === 'rows' ? formatFull(n) : formatPercent(n * 100, n < 0.1 ? 2 : 1))
function allowed(m: HoldMeasure) {
  if (m.low !== null && m.high !== null) return t('importGate.between', { low: value(m, m.low), high: value(m, m.high) })
  if (m.low !== null) return t('importGate.atLeast', { low: value(m, m.low) })
  return m.high === null ? '—' : t('importGate.atMost', { high: value(m, m.high) })
}

const failure = computed(() => {
  const error = decide.error.value
  if (!error) return null
  return error instanceof ApiError ? (error.problem?.detail ?? error.message) : t('importGate.notTaken')
})

function ask(decision: 'release' | 'refuse') {
  reason.value = ''
  decide.reset()
  asking.value = decision
}
async function submit() {
  if (!asking.value || reason.value.trim().length < 10) return
  try {
    await decide.mutateAsync({ jobId: props.jobId, decision: asking.value, reason: reason.value.trim() })
    asking.value = null
  } catch {
    // Said in the dialog, which stays open with the reason in it.
  }
}
</script>

<template>
  <Card :title="t('importGate.title')" :subtitle="t('importGate.subtitle', { n: formatFull(hold.files) }, hold.files)">
    <Notice v-if="waiting" tone="warning">
      {{ t('importGate.nothingWritten') }}
      <template v-if="hold.waitingBehind">{{ ' ' }}{{ t('importGate.behindLong', { n: formatFull(hold.waitingBehind) }, hold.waitingBehind) }}</template>
    </Notice>
    <Notice v-else>
      <I18nT :keypath="`importGate.${hold.decision}`" scope="global">
        <template #person><bdi>{{ hold.decidedBy }}</bdi></template>
        <template #when><DateText :value="hold.decidedAt" as="datetime" /></template>
        <template #reason><bdi>{{ hold.reason }}</bdi></template>
      </I18nT>
    </Notice>

    <div class="relative mt-3 overflow-x-auto">
      <DataTable :label="t('importGate.title')" :rows="hold.measures" :row-key="m => m.measure" compact>
        <template #headers>
          <th scope="col" class="font-medium">{{ t('importGate.column.measure') }}</th>
          <th scope="col" class="text-end font-medium">{{ t('importGate.column.file') }}</th>
          <th scope="col" class="text-end font-medium">{{ t('importGate.column.usual') }}</th>
          <th scope="col" class="text-end font-medium">{{ t('importGate.column.allowed') }}</th>
          <th scope="col"><span class="sr-only">{{ t('importGate.column.result') }}</span></th>
        </template>
        <template #cells="{ row: m }">
          <th scope="row" class="text-start font-normal">{{ t(`importGate.measure.${m.measure}`) }}</th>
          <td class="tabular text-end" :class="m.out ? 'font-semibold text-[var(--c-warning-text)]' : ''">{{ value(m, m.value) }}</td>
          <td class="tabular text-end">{{ value(m, m.usual) }}</td>
          <td class="tabular text-end text-[var(--c-text-secondary)]">{{ allowed(m) }}</td>
          <td><StatusBadge :tone="m.out ? 'warning' : 'neutral'" compact>{{ t(m.out ? 'importGate.out' : 'importGate.fine') }}</StatusBadge></td>
        </template>
      </DataTable>
    </div>

    <template v-if="waiting">
      <div v-if="mayDecide" class="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" size="sm" @click="ask('release')">{{ t('importGate.release') }}</Button>
        <Button size="sm" @click="ask('refuse')">{{ t('importGate.refuse') }}</Button>
      </div>
      <p v-else class="mt-3 text-xs text-[var(--c-text-secondary)]">{{ t('importGate.noPermission') }}</p>
    </template>

    <Modal
      :open="asking !== null"
      :title="t(asking === 'refuse' ? 'importGate.refuseTitle' : 'importGate.releaseTitle')"
      :description="t(asking === 'refuse' ? 'importGate.refuseEffect' : 'importGate.releaseEffect')"
      size="sm" :busy="decide.isPending.value" @close="asking = null" @submit="submit"
    >
      <Field v-slot="{ control }" :label="t('importGate.reason')">
        <FieldInput v-bind="control" v-model="reason" dir="auto" :rows="3" maxlength="500" required :placeholder="t('importGate.reasonExample')" />
      </Field>
      <Notice v-if="failure" tone="danger" class="mt-2">{{ failure }}</Notice>
      <template #actions>
        <Button variant="ghost" :disabled="decide.isPending.value" @click="asking = null">{{ t('actions.cancel') }}</Button>
        <Button
          type="submit" :variant="asking === 'refuse' ? 'danger' : 'primary'"
          :pending="decide.isPending.value" :disabled="reason.trim().length < 10"
        >{{ t(asking === 'refuse' ? 'importGate.refuse' : 'importGate.release') }}</Button>
      </template>
    </Modal>
  </Card>
</template>
