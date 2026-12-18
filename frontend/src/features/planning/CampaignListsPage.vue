<script setup lang="ts">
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

function what(r: CampaignExport) {
  const narrowed = [r.filter.vendor, r.filter.model, r.filter.deviceType].filter(Boolean).join(', ')
  return `${r.view === 'esim' ? t('dashboard.widget.options.esim') : t('screens.planning.label2g3GSunset')}: ${r.class}${r.reason ? ` (${r.reason})` : ''}${narrowed ? ` - ${narrowed}` : ''}`
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <header>
      <h1 class="text-lg font-semibold tracking-tight">{{ t('settings.sections.campaignLists') }}</h1>
      <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.planning.listsOfNumbersTakenOutOfThe') }}
      </p>
    </header>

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
            <table class="w-full text-xs">
              <thead class="bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
                <tr>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.planning.list') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.widget.options.numbers') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.help.why') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('screens.planning.askedBy') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.risk.list.column.status') }}</th>
                  <th scope="col" class="px-3 py-2"><span class="sr-only">{{ t('screens.explorer.actions') }}</span></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in list.data.value.requests" :key="r.id" class="border-t align-top">
                  <td class="px-3 py-2">
                    <p>{{ what(r) }}</p>
                    <p class="tabular text-2xs text-[var(--c-text-muted)]">
  <I18nT keypath="screens.planning.deliveryLabel" scope="global">
    <template #delivery><DeliveryText :sequence="r.asOfSequence" :date="r.asOfDate" /></template>
  </I18nT>
</p>
                  </td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(r.rowCount) }}</td>
                  <td class="max-w-72 px-3 py-2 text-[var(--c-text-secondary)]">{{ r.purpose }}</td>
                  <td class="px-3 py-2 whitespace-nowrap">
                    {{ r.requestedBy }}
                    <p class="text-2xs text-[var(--c-text-muted)]"><DateText :value="r.requestedAt" as="datetime" /></p>
                  </td>
                  <td class="px-3 py-2">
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
                  <td class="px-3 py-2">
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
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        <p v-if="download.isError.value" class="text-xs text-[var(--c-danger-text)]" role="alert">
          {{ (download.error.value as Error | null)?.message }}
        </p>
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
      <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
        {{ t('screens.planning.aNoteForTheRecordOptional') }}
        <textarea dir="auto" v-model="note" rows="2" maxlength="1000" class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 py-2 text-sm text-[var(--c-text)]" />
      </label>
      <p v-if="decide.isError.value" class="mt-2 text-xs text-[var(--c-danger-text)]" role="alert">
        {{ (decide.error.value as Error | null)?.message }}
      </p>
      <template #actions>
        <Button variant="ghost" :disabled="decide.isPending.value" @click="deciding = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" :variant="deciding?.approve ? 'primary' : 'danger'" :pending="decide.isPending.value">
          {{ deciding?.approve ? t('screens.devices.approve') : t('screens.devices.reject') }}
        </Button>
      </template>
    </Modal>
  </div>
</template>
