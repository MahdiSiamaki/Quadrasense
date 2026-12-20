<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { I18nT, useI18n } from 'vue-i18n'
import { ref } from 'vue'
import { saveFile } from '@/api/client'
import {
  useCampaignExports,
  useDecideCampaignExport,
  useDownloadCampaignExport,
  useWithdrawCampaignExport,
  type CampaignExport,
} from '@/api/campaigns'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import { formatFull } from '@/lib/format'
import DeliveryText from './DeliveryText.vue'

const { t } = useI18n()

/**
 * Campaign lists: one's own requests to download, and - for an approver - everybody's to decide.
 *
 * What a list is, how many numbers it holds and why it was asked for are shown before anyone decides;
 * whether a person may download or decide is the server's answer, carried with each request.
 */
const list = useCampaignExports(true)
const decide = useDecideCampaignExport()
const withdraw = useWithdrawCampaignExport()
const download = useDownloadCampaignExport()

const deciding = ref<{ request: CampaignExport; approve: boolean } | null>(null)
const note = ref('')

function openDecision(request: CampaignExport, approve: boolean) {
  note.value = ''
  deciding.value = { request, approve }
}

async function submitDecision() {
  if (!deciding.value) return
  await decide.mutateAsync({ id: deciding.value.request.id, approve: deciding.value.approve, note: note.value.trim() || undefined })
  deciding.value = null
}

async function take(request: CampaignExport) {
  saveFile(await download.mutateAsync(request.id), `campaign-${request.id}.csv`)
}

const STATUS: Record<CampaignExport['status'], string> = {
  get pending() { return t('screens.planning.waitingForApproval') },
  get approved() { return t('screens.devices.approved') },
  get rejected() { return t('screens.devices.rejected') },
  get withdrawn() { return t('screens.planning.withdrawn') },
}

/** A list keeps the codes of its class and reason: each is shown in the words Planning gives it (ClickHousePlanningReader). */
const CODE_WORDS: Record<string, string> = {
  'ready-lte': 'service.planningReadyLTEOr5G',
  'ready-lpwan': 'service.planningReadyLTEMNBIoTOnly',
  exposed: 'service.planningExposed2G3GOnly',
  'not-assessable': 'service.planningNotAssessable',
  capable: 'service.planningAnESIMCapableHandset',
  'not-capable': 'service.planningNoESIMCapableHandsetEveryOneKnown',
  'not-stated': 'service.planningNotStatedForAtLeastOneHandset',
  'unregistered-tac': 'service.planningATACTheGSMACatalogueDoesNotHold',
  'no-bands': 'service.planningAModelWhoseRecordListsNoBand',
}
const words = (code: string) => (CODE_WORDS[code] ? t(CODE_WORDS[code]) : code)

function what(r: CampaignExport) {
  const narrowed = [r.filter.vendor, r.filter.model, r.filter.deviceType].filter(Boolean).join(', ')
  const view = r.view === 'esim' ? t('dashboard.widget.options.esim') : t('screens.planning.label2g3GSunset')
  // The catalogue's names keep their own direction inside a Persian sentence.
  return `${view}: ${words(r.class)}${r.reason ? ` (${words(r.reason)})` : ''}${narrowed ? ` - \u2068${narrowed}\u2069` : ''}`
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('settings.sections.campaignLists')" article="planning" :help="t('screens.planning.listsOfNumbersTakenOutOfThe')" />

    <AsyncBoundary
      :is-loading="list.isPending.value"
      :is-error="list.isError.value"
      :error="list.error.value"
      min-height="8rem"
      @retry="list.refetch()"
    >
      <template v-if="list.data.value">
        <p class="text-xs text-[var(--c-text-secondary)]">
          {{ list.data.value.approvalThreshold === 0
            ? t('screens.planning.everyListNeedsASecondPersonS')
            : t('screens.planning.approvalLimit', { n: formatFull(list.data.value.approvalThreshold) }, list.data.value.approvalThreshold) }}
          {{ t('screens.planning.validFor', { n: formatFull(list.data.value.validHours) }, list.data.value.validHours) }}
        </p>

        <Card flush>
          <p v-if="list.data.value.requests.length === 0" class="px-4 py-8 text-center text-xs text-[var(--c-text-muted)]">
            {{ t('screens.planning.noCampaignListsYetAskForOne') }}
          </p>
          <div v-else class="relative overflow-x-auto">
            <DataTable
              :label="t('settings.sections.campaignLists')"
              :rows="list.data.value.requests"
              :row-key="r => r.id"
              compact
              two-lines
            >
              <template #headers>
                <th scope="col" class="font-medium">{{ t('screens.planning.list') }}</th>
                <th scope="col" class="text-end font-medium">{{ t('dashboard.widget.options.numbers') }}</th>
                <th scope="col" class="font-medium">{{ t('screens.help.why') }}</th>
                <th scope="col" class="font-medium">{{ t('screens.planning.askedBy') }}</th>
                <th scope="col" class="font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
                <th scope="col"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
              </template>
              <template #cells="{ row: r }">
                                  <td>
                                    <p>{{ what(r) }}</p>
                                    <p class="tabular text-2xs text-[var(--c-text-muted)]">
                  <I18nT keypath="screens.planning.deliveryLabel" scope="global">
                    <template #delivery><DeliveryText :sequence="r.asOfSequence" :date="r.asOfDate" /></template>
                  </I18nT>
                </p>
                                  </td>
                                  <td class="tabular text-end">{{ formatFull(r.rowCount) }}</td>
                                  <td class="max-w-72 text-[var(--c-text-secondary)]">{{ r.purpose }}</td>
                                  <td class="whitespace-nowrap">
                                    {{ r.requestedBy }}
                                    <p class="text-2xs text-[var(--c-text-muted)]"><DateText :value="r.requestedAt" as="datetime" /></p>
                                  </td>
                                  <td>
                                    <p>{{ STATUS[r.status] }}</p>
                                    <p v-if="r.decidedBy" class="text-2xs text-[var(--c-text-muted)]">
                                      <I18nT :keypath="r.decisionNote ? 'screens.planning.decisionWithNote' : 'screens.planning.decisionBy'" scope="global">
                                        <template #person><bdi>{{ r.decidedBy }}</bdi></template>
                                        <template #note><bdi>{{ r.decisionNote }}</bdi></template>
                                      </I18nT>
                                    </p>
                                    <p v-else-if="r.status === 'approved' && !r.needsApproval" class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.withinTheThreshold') }}</p>
                                    <p v-if="r.status === 'approved' && r.expiresAt" class="text-2xs text-[var(--c-text-muted)]">
                                      <I18nT keypath="screens.planning.downloadUntil" scope="global" :plural="r.downloads">
                                        <template #until><DateText :value="r.expiresAt" as="datetime" /></template>
                                        <template #n>{{ formatFull(r.downloads) }}</template>
                                      </I18nT>
                                    </p>
                                  </td>
                                  <td>
                                    <div class="flex flex-wrap justify-end gap-1.5">
                                      <Button v-if="r.canDownload" size="sm" variant="primary" :pending="download.isPending.value" @click="take(r)">
                                        {{ t('actions.download') }}
                                      </Button>
                                      <template v-if="r.canDecide">
                                        <Button size="sm" variant="primary" @click="openDecision(r, true)">{{ t('screens.devices.approve') }}</Button>
                                        <Button size="sm" variant="secondary" @click="openDecision(r, false)">{{ t('screens.devices.reject') }}</Button>
                                      </template>
                                      <Button
                                        v-if="r.canDownload || (r.status === 'pending' && !r.canDecide)"
                                        size="sm"
                                        variant="ghost"
                                        @click="withdraw.mutate(r.id)"
                >
                                        {{ t('screens.planning.withdraw') }}
                                      </Button>
                                    </div>
                                  </td>
              </template>
            </DataTable>
          </div>
        </Card>
        <Notice v-if="download.isError.value" tone="danger">
          {{ (download.error.value as Error | null)?.message }}
        </Notice>
      </template>
    </AsyncBoundary>

    <Modal
      :open="!!deciding"
      :title="deciding?.approve ? t('screens.planning.approveThisCampaignList') : t('screens.planning.rejectThisCampaignList')"
      :description="deciding ? t('screens.planning.numbersAskedForBy', { v0: formatFull(deciding.request.rowCount), v1: deciding.request.requestedBy, v2: deciding.request.purpose }) : ''"
      size="sm"
      :busy="decide.isPending.value"
      @close="deciding = null"
      @submit="submitDecision"
    >
      <Field :label="t('screens.planning.aNoteForTheRecordOptional')" v-slot="{ control }">
        <FieldInput v-bind="control" dir="auto" v-model="note" :rows="2" maxlength="1000" />
      </Field>
      <Notice v-if="decide.isError.value" tone="danger" class="mt-2">
        {{ (decide.error.value as Error | null)?.message }}
      </Notice>
      <template #actions>
        <Button variant="ghost" :disabled="decide.isPending.value" @click="deciding = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" :variant="deciding?.approve ? 'primary' : 'danger'" :pending="decide.isPending.value">
          {{ deciding?.approve ? t('screens.devices.approve') : t('screens.devices.reject') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>
