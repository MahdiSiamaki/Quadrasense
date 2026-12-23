<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { saveFile } from '@/api/client'
import {
  useDownloadIdentifierExport,
  useIdentifierExports,
  useRequestIdentifierExport,
  type ExportSubject,
  type IdentifierExport,
  type IdentifierExportRequest,
  type IdentifierKind,
} from '@/api/identifierExports'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import DeliveryText from '@/features/planning/DeliveryText.vue'
import { formatFull } from '@/lib/format'
import { kindsText, subjectText } from './subject'

/**
 * Asks for a file that names numbers, SIMs or handsets - from Explorer, a risk list or Planning.
 *
 * One dialog for all of them because it is one rule (NF-24): a reason, how much of the day's allowance is
 * left, and what happens next, all said before the button is pressed. Within the allowance the file is saved
 * at once; over it, and for every campaign list, a second person decides. The server counts and decides again.
 */
const props = defineProps<{
  open: boolean
  request: IdentifierExportRequest
  subject: ExportSubject
  identifiers: IdentifierKind[]
  /** Rows the file would hold; null where only the server counts them. */
  rows: number | null
  fileName: string
}>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const PURPOSE = { least: 10, most: 1000 }
const purpose = ref('')
const done = ref<IdentifierExport | null>(null)
/** Asked for and granted, but not saved yet: its rows are already taken, so a second try only downloads. */
const granted = ref<number | null>(null)
const exports = useIdentifierExports(() => props.open)
const ask = useRequestIdentifierExport()
const download = useDownloadIdentifierExport()

watch(() => props.open, (open) => {
  if (!open) return
  purpose.value = ''
  done.value = null
  granted.value = null
  ask.reset()
  download.reset()
})

const campaign = computed(() => props.request.source === 'campaign')
const threshold = computed(() => exports.data.value?.campaignThreshold ?? 0)
const allowance = computed(() => exports.data.value?.allowance ?? null)
const left = computed(() => (allowance.value ? Math.max(0, allowance.value.rows - allowance.value.taken) : null))
/** The rows still to be taken from what is left: none once the request is granted. */
const asking = computed(() => (granted.value === null ? (props.rows ?? 0) : 0))
const over = computed(() => left.value !== null && asking.value > left.value)
const needsApproval = computed(() => campaign.value || over.value)
const busy = computed(() => ask.isPending.value || download.isPending.value)
const part = (rows: number) => `${Math.min(100, (100 * rows) / Math.max(1, allowance.value?.rows ?? 1))}%`
const problem = computed(() => (ask.error.value ?? download.error.value) as Error | null)

async function submit() {
  if (done.value) return emit('close')
  try {
    if (granted.value === null) {
      const made = await ask.mutateAsync({ ...props.request, purpose: purpose.value.trim() })
      if (campaign.value || !made.canDownload) {
        done.value = made
        return
      }
      granted.value = made.id
    }
    saveFile(await download.mutateAsync(granted.value), props.fileName)
    emit('close')
  } catch {
    // Said in the dialog, from the request's or the download's own error.
  }
}
</script>

<template>
  <Modal
    :open="open"
    :title="t(campaign ? 'screens.planning.requestACampaignList' : 'identifierExports.title')"
    :description="t('identifierExports.recorded', { kinds: kindsText(identifiers) })"
    :busy="busy"
    @close="emit('close')"
    @submit="submit"
  >
    <div v-if="!done" class="flex flex-col gap-4 text-sm">
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
        <dt class="text-[var(--c-text-muted)]">{{ t('identifierExports.what') }}</dt>
        <dd>{{ subjectText(subject) }}</dd>
        <template v-if="subject.source === 'campaign'">
          <dt class="text-[var(--c-text-muted)]">{{ t('screens.planning.delivery') }}</dt>
          <dd class="tabular"><DeliveryText :sequence="subject.asOfSequence" :date="subject.asOfDate" /></dd>
        </template>
        <template v-if="rows !== null">
          <dt class="text-[var(--c-text-muted)]">{{ t('identifierExports.rows') }}</dt>
          <dd class="tabular font-medium">{{ formatFull(rows) }}</dd>
        </template>
      </dl>

      <Field v-slot="{ control }" :label="t('identifierExports.why')" :hint="t('screens.planning.atLeast10Characters')" required>
        <FieldInput
          v-bind="control" v-model="purpose" dir="auto" :rows="3" :maxlength="PURPOSE.most" required
          :placeholder="t(campaign ? 'screens.planning.forExampleThe2G3GMigrationCampaign' : 'identifierExports.example')"
        />
      </Field>

      <p v-if="campaign" class="text-xs text-[var(--c-text-secondary)]">
        {{ threshold === 0
          ? t('screens.planning.everyCampaignListIsApprovedByA')
          : t('screens.planning.approvalRequired', { n: formatFull(threshold) }, threshold) }}
        {{ t('screens.planning.nobodyApprovesTheirOwn') }}
      </p>
      <!-- Its room is kept while the allowance is read, so the buttons below stay where they are. -->
      <div v-else class="flex flex-col gap-2 border-t pt-3 text-xs" :aria-busy="exports.isPending.value">
        <p class="flex flex-wrap justify-between gap-x-4 text-[var(--c-text-secondary)]">
          <span>{{ t('identifierExports.allowance') }}</span>
          <span v-if="allowance" class="tabular">{{ t('identifierExports.taken', { taken: formatFull(allowance.taken), rows: formatFull(allowance.rows) }) }}</span>
        </p>
        <div class="flex h-1.5 overflow-hidden rounded-full bg-[var(--c-surface-sunken)]" aria-hidden="true">
          <template v-if="allowance">
            <span class="bg-[var(--c-border-strong)]" :style="{ width: part(allowance.taken) }" />
            <span :class="over ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-accent)]'" :style="{ width: part(asking) }" />
          </template>
        </div>
        <p class="text-pretty" :class="over ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-text-secondary)]'">
          {{ !allowance
            ? t(exports.isError.value ? 'identifierExports.unread' : 'states.loading')
            : over
              ? t('identifierExports.over', { n: formatFull(left ?? 0) }, left ?? 0)
              : t('identifierExports.atOnce', { n: formatFull((left ?? 0) - asking) }, (left ?? 0) - asking) }}
        </p>
      </div>

      <Notice v-if="problem" tone="danger">{{ problem.message || t('screens.planning.notAccepted') }}</Notice>
    </div>

    <Notice v-else>
      <p class="text-sm font-medium">
        {{ t('screens.planning.decisionSize', { status: done.status === 'approved' ? t('screens.devices.approved') : t('screens.planning.waitingForASecondPerson'), n: formatFull(done.rowCount) }, done.rowCount) }}
      </p>
      <p class="mt-2 text-xs text-[var(--c-text-secondary)]">
        <I18nT v-if="done.status === 'approved'" keypath="screens.planning.expires" scope="global">
          <template #when><DateText :value="done.expiresAt" as="datetime" /></template>
        </I18nT>
        <template v-else>{{ t('identifierExports.told') }}</template>
      </p>
      <RouterLink to="/settings/identifier-exports" class="mt-2 block w-fit text-xs text-[var(--c-accent)] hover:underline">
        {{ t('identifierExports.open') }}
      </RouterLink>
    </Notice>

    <template #actions>
      <Button v-if="!done" variant="ghost" :disabled="busy" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="busy" :disabled="!done && purpose.trim().length < PURPOSE.least">
        {{ done ? t('common.close') : t(needsApproval ? 'identifierExports.send' : 'dashboard.cards.run.export') }}
      </Button>
    </template>
  </Modal>
</template>
