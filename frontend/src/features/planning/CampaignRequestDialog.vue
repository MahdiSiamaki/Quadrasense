<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useCampaignExports, useRequestCampaignExport, type CampaignExport } from '@/api/campaigns'
import type { PlanningFilter } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import { formatFull } from '@/lib/format'
import DeliveryText from './DeliveryText.vue'

const { t } = useI18n()

/**
 * Asks for a campaign list: the numbers of one class, for a reason that is recorded, shown to the
 * approver and audited. Above the threshold a second person approves; the server decides, counts the
 * list again, and says which it is.
 */
const props = defineProps<{
  open: boolean
  view: 'sunset' | 'esim'
  planningClass: string
  classLabel: string
  reason: string | null
  run: { runId: number; asOfSequence: number; asOfDate: string | null }
  filter: PlanningFilter
}>()

const emit = defineEmits<{ close: [] }>()

const purpose = ref('')
const done = ref<CampaignExport | null>(null)
const settings = useCampaignExports(true)
const ask = useRequestCampaignExport()

watch(
  () => props.open,
  (open) => {
    if (open) {
      purpose.value = ''
      done.value = null
      ask.reset()
    }
  },
)

const threshold = computed(() => settings.data.value?.approvalThreshold ?? 0)
const filters = computed(() =>
  [
    props.filter.vendor && t('screens.planning.vendor', { v0: props.filter.vendor }),
    props.filter.model && t('screens.planning.model', { v0: props.filter.model }),
    props.filter.deviceType && t('screens.planning.type', { v0: props.filter.deviceType }),
  ]
    .filter(Boolean)
    .join(', '),
)

async function submit() {
  if (done.value) {
    emit('close')
    return
  }

  done.value = await ask.mutateAsync({
    view: props.view,
    class: props.planningClass,
    reason: props.reason,
    runId: props.run.runId,
    purpose: purpose.value.trim(),
    ...props.filter,
  })
}
</script>

<template>
  <Modal
    :open="open"
    :title="t('screens.planning.requestACampaignList')"
    :description="t('screens.planning.theNumbersLeaveTheSystemAsA')"
    :busy="ask.isPending.value"
    @close="emit('close')"
    @submit="submit"
  >
    <div v-if="!done" class="flex flex-col gap-3 text-sm">
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        <dt class="text-[var(--c-text-muted)]">{{ t('screens.planning.class') }}</dt>
        <dd>{{ classLabel }}</dd>
        <dt class="text-[var(--c-text-muted)]">{{ t('screens.planning.narrowedTo') }}</dt>
        <dd>{{ filters || t('screens.planning.everyModel') }}</dd>
        <dt class="text-[var(--c-text-muted)]">{{ t('screens.planning.delivery') }}</dt>
        <dd class="tabular"><DeliveryText :sequence="run.asOfSequence" :date="run.asOfDate" /></dd>
      </dl>

      <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
        {{ t('screens.planning.whyIsThisListNeeded') }}
        <textarea dir="auto"
          v-model="purpose"
          rows="3"
          maxlength="1000"
          required
          class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 py-2 text-sm text-[var(--c-text)]"
          :placeholder="t('screens.planning.forExampleThe2G3GMigrationCampaign')"
        />
        <span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.atLeast10Characters') }}</span>
      </label>

      <p class="text-2xs text-[var(--c-text-muted)]">
        <template v-if="threshold === 0">{{ t('screens.planning.everyCampaignListIsApprovedByA') }}</template>
        <template v-else>
          {{ t('screens.planning.approvalRequired', { n: formatFull(threshold) }, threshold) }}
        </template>
        {{ t('screens.planning.nobodyApprovesTheirOwn') }}
      </p>

      <p v-if="ask.isError.value" class="text-xs text-[var(--c-danger-text)]" role="alert">
        {{ (ask.error.value as Error | null)?.message ?? t('screens.planning.notAccepted') }}
      </p>
    </div>

    <div v-else class="flex flex-col gap-2 text-sm" role="status">
      <p class="font-medium">
        {{ t('screens.planning.decisionSize', { status: done.status === 'approved' ? t('screens.devices.approved') : t('screens.planning.waitingForASecondPerson'), n: formatFull(done.rowCount) }, done.rowCount) }}
      </p>
      <p class="text-xs text-[var(--c-text-secondary)]">
        <template v-if="done.status === 'approved'">
  <I18nT keypath="screens.planning.expires" scope="global">
    <template #when><DateText :value="done.expiresAt" as="datetime" /></template>
  </I18nT>
</template>
        <template v-else>{{ t('screens.planning.someoneHoldingTheApprovalPermissionDecidesYou') }}</template>
      </p>
      <RouterLink to="/settings/campaign-lists" class="w-fit text-xs text-[var(--c-accent)] hover:underline">
        {{ t('screens.planning.openCampaignLists') }}
      </RouterLink>
    </div>

    <template #actions>
      <Button variant="ghost" v-if="!done" :disabled="ask.isPending.value" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="ask.isPending.value" :disabled="!done && purpose.trim().length < 10">
        {{ done ? t('common.close') : t('screens.planning.request') }}
      </Button>
    </template>
  </Modal>
</template>
