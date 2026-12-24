<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { saveFile } from '@/api/client'
import {
  useDecideIdentifierExport,
  useDownloadIdentifierExport,
  useIdentifierExports,
  useWithdrawIdentifierExport,
  type IdentifierExport,
} from '@/api/identifierExports'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import DeliveryText from '@/features/planning/DeliveryText.vue'
import { formatFull } from '@/lib/format'
import { kindsText, subjectText } from './subject'
import { useRoute } from 'vue-router'
import { Permission, useAuth } from '@/features/auth/useAuth'
import ExtractList from '@/features/extracts/ExtractList.vue'

/**
 * Every file that names numbers, SIMs or handsets: one's own to download, and - for an approver - everybody's
 * to decide (NF-24). It was Campaign lists until Explorer's and the risk lists' files joined the same rule.
 *
 * What a file holds, how many rows, and why it was asked for are shown before anyone decides; whether a
 * person may download or decide is the server's answer, carried with each request.
 *
 * Official extracts (NF-28) are the other way an identifier leaves this system, so they stand beside the files.
 */
const { t } = useI18n()
const route = useRoute()
const { can, canAny } = useAuth()
const files = computed(() => canAny(Permission.DataExport, Permission.CampaignExport, Permission.CampaignApprove))
const tab = computed(() => (can(Permission.ExtractIssue) && (route.query['tab'] === 'extracts' || !files.value) ? 'extracts' : 'files'))
const tabs = computed(() => files.value && can(Permission.ExtractIssue) ? [
  { id: 'files', label: t('extracts.exports'), to: { query: {} } }, { id: 'extracts', label: t('extracts.many'), to: { query: { tab: 'extracts' } } },
] : undefined)
const list = useIdentifierExports(files)
const decide = useDecideIdentifierExport()
const withdraw = useWithdrawIdentifierExport()
const download = useDownloadIdentifierExport()

type Show = 'all' | 'waiting'
const show = ref<Show>('all')
const waiting = computed(() => list.data.value?.requests.filter((r) => r.status === 'pending') ?? [])
const rows = computed(() => (show.value === 'waiting' ? waiting.value : (list.data.value?.requests ?? [])))
const SHOW = computed(() => [
  { value: 'all' as const, label: t('dashboard.form.all') },
  { value: 'waiting' as const, label: t('identifierExports.waiting', { n: formatFull(waiting.value.length) }) },
])

const deciding = ref<{ request: IdentifierExport; approve: boolean } | null>(null)
const note = ref('')

function openDecision(request: IdentifierExport, approve: boolean) {
  note.value = ''
  decide.reset()
  deciding.value = { request, approve }
}

async function submitDecision() {
  if (!deciding.value) return
  try {
    await decide.mutateAsync({ id: deciding.value.request.id, approve: deciding.value.approve, note: note.value.trim() || undefined })
    deciding.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}

async function take(request: IdentifierExport) {
  const file = await download.mutateAsync(request.id).catch(() => null) // the page says why
  if (file) saveFile(file, `${request.subject.source}-${request.id}.csv`)
}

const STATUS = computed<Record<IdentifierExport['status'], { text: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }>>(() => ({
  pending: { text: t('screens.planning.waitingForApproval'), tone: 'warning' },
  approved: { text: t('screens.devices.approved'), tone: 'success' },
  rejected: { text: t('screens.devices.rejected'), tone: 'danger' },
  withdrawn: { text: t('screens.planning.withdrawn'), tone: 'neutral' },
}))

const columns = computed<DataColumn[]>(() => [
  { key: 'what', label: t('identifierExports.file') },
  { key: 'rows', label: t('identifierExports.rows'), numeric: true, nowrap: true },
  { key: 'why', label: t('screens.help.why') },
  { key: 'who', label: t('screens.planning.askedBy') },
  { key: 'status', label: t('dashboard.cards.risk.list.column.status') },
  { key: 'actions', label: t('screens.explorer.actions'), numeric: true },
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('settings.sections.identifierExports')" article="identifier-exports" :help="t('identifierExports.pageHelp')" :tabs="tabs" :tab="tab" />

    <ExtractList v-if="tab === 'extracts'" />
    <AsyncBoundary
      v-else
      :is-loading="list.isPending.value"
      :is-error="list.isError.value"
      :error="list.error.value"
      min-height="8rem"
      @retry="list.refetch()"
    >
      <template v-if="list.data.value">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <p class="max-w-3xl text-pretty text-xs text-[var(--c-text-secondary)]">
            {{ t('identifierExports.rule', { n: formatFull(list.data.value.allowance.rows), taken: formatFull(list.data.value.allowance.taken) }, list.data.value.allowance.rows) }}
            {{ t('identifierExports.valid', { n: formatFull(list.data.value.validHours) }, list.data.value.validHours) }}
          </p>
          <SegmentedControl v-if="waiting.length" v-model="show" :options="SHOW" :label="t('filterBar.show')" />
        </div>

        <Card flush>
          <p v-if="rows.length === 0" class="px-4 py-8 text-center text-xs text-[var(--c-text-muted)]">{{ t('identifierExports.none') }}</p>
          <div v-else class="relative overflow-x-auto">
            <DataTable :columns="columns" :label="t('settings.sections.identifierExports')" :rows="rows" :row-key="r => r.id" compact two-lines>
              <template #cell="{ row: r, column }">
                <template v-if="column.key === 'what'">
                  <p>{{ subjectText(r.subject) }}</p>
                  <p class="text-2xs text-[var(--c-text-muted)]">
                    {{ t('identifierExports.names', { kinds: kindsText(r.identifiers) }) }}
                    <template v-if="r.subject.source === 'campaign'">
                      · <I18nT keypath="screens.planning.deliveryLabel" scope="global">
                        <template #delivery><DeliveryText :sequence="r.subject.asOfSequence" :date="r.subject.asOfDate" /></template>
                      </I18nT>
                    </template>
                    <template v-else-if="r.subject.source === 'risk' && r.subject.asOf"> · <DateText :value="r.subject.asOf" /></template>
                  </p>
                </template>
                <template v-else-if="column.key === 'rows'">
                  {{ formatFull(r.rowCount) }}
                  <p v-if="r.heldBack" class="text-2xs text-[var(--c-text-muted)]">{{ t('identifierExports.held', { n: formatFull(r.heldBack) }) }}</p>
                </template>
                <p v-else-if="column.key === 'why'" class="max-w-72 text-pretty text-[var(--c-text-secondary)]"><bdi>{{ r.purpose }}</bdi></p>
                <template v-else-if="column.key === 'who'">
                  <bdi>{{ r.requestedBy }}</bdi>
                  <p class="text-2xs whitespace-nowrap text-[var(--c-text-muted)]"><DateText :value="r.requestedAt" as="datetime" /></p>
                </template>
                <template v-else-if="column.key === 'status'">
                  <StatusBadge compact :tone="STATUS[r.status].tone">{{ STATUS[r.status].text }}</StatusBadge>
                  <p v-if="r.decidedBy" class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                    <I18nT :keypath="r.decisionNote ? 'screens.planning.decisionWithNote' : 'screens.planning.decisionBy'" scope="global">
                      <template #person><bdi>{{ r.decidedBy }}</bdi></template>
                      <template #note><bdi>{{ r.decisionNote }}</bdi></template>
                    </I18nT>
                  </p>
                  <p v-else-if="r.status === 'approved' && !r.needsApproval" class="mt-0.5 text-2xs text-[var(--c-text-muted)]">{{ t('identifierExports.within') }}</p>
                  <p v-if="r.status === 'approved' && r.expiresAt" class="text-2xs text-[var(--c-text-muted)]">
                    <I18nT keypath="screens.planning.downloadUntil" scope="global" :plural="r.downloads">
                      <template #until><DateText :value="r.expiresAt" as="datetime" /></template>
                      <template #n>{{ formatFull(r.downloads) }}</template>
                    </I18nT>
                  </p>
                </template>
                <div v-else class="flex justify-end gap-1.5">
                  <Button v-if="r.canDownload" size="sm" variant="primary" :pending="download.isPending.value" @click="take(r)">
                    {{ t('actions.download') }}
                  </Button>
                  <template v-if="r.canDecide">
                    <Button size="sm" variant="primary" @click="openDecision(r, true)">{{ t('screens.devices.approve') }}</Button>
                    <Button size="sm" variant="secondary" @click="openDecision(r, false)">{{ t('screens.devices.reject') }}</Button>
                  </template>
                  <Button v-if="r.status === 'pending' && !r.canDecide" size="sm" variant="ghost" @click="withdraw.mutate(r.id)">
                    {{ t('screens.planning.withdraw') }}
                  </Button>
                </div>
              </template>
            </DataTable>
          </div>
        </Card>
        <Notice v-if="download.isError.value" tone="danger">{{ (download.error.value as Error | null)?.message }}</Notice>
      </template>
    </AsyncBoundary>

    <Modal
      :open="!!deciding"
      :title="t(deciding?.approve ? 'identifierExports.approveTitle' : 'identifierExports.rejectTitle')"
      :description="deciding ? t('identifierExports.asked', { n: formatFull(deciding.request.rowCount), person: deciding.request.requestedBy, why: deciding.request.purpose }, deciding.request.rowCount) : ''"
      size="sm"
      :busy="decide.isPending.value"
      @close="deciding = null"
      @submit="submitDecision"
    >
      <p v-if="deciding" class="mb-3 text-sm">{{ subjectText(deciding.request.subject) }}</p>
      <Field v-slot="{ control }" :label="t('screens.planning.aNoteForTheRecordOptional')">
        <FieldInput v-bind="control" v-model="note" dir="auto" :rows="2" maxlength="1000" />
      </Field>
      <Notice v-if="decide.isError.value" tone="danger" class="mt-2">{{ (decide.error.value as Error | null)?.message }}</Notice>
      <template #actions>
        <Button variant="ghost" :disabled="decide.isPending.value" @click="deciding = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" :variant="deciding?.approve ? 'primary' : 'danger'" :pending="decide.isPending.value">
          {{ deciding?.approve ? t('screens.devices.approve') : t('screens.devices.reject') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>
