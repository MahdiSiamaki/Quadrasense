<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ExportSubject, IdentifierExportRequest } from '@/api/identifierExports'
import { useSegments } from '@/api/catalogue'
import type { PlanningFilter, PlanningListView, PlanningRun } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import PlanningNumbers from './PlanningNumbers.vue'

/**
 * The numbers of one class, and the campaign list of all of them: the same card on every tab that can name numbers.
 * Only for those who may look a number up, and only in a run that kept them.
 */
const props = defineProps<{
  view: PlanningListView
  planningClass: string
  reason?: string | null
  run: PlanningRun
  filter: PlanningFilter
  /** The class's size where the page knows it; null where only the list does. */
  rows?: number | null
  title?: string
  /** Why this class cannot be listed under these filters. */
  unavailable?: string | false
}>()
const { t } = useI18n()
const { can } = useAuth()
const canCampaign = computed(() => can(Permission.CampaignExport))
const requesting = ref(false)
const listed = ref<number | null>(null)
const segments = useSegments(() => !!props.filter.segment)
const segment = computed(() => (props.filter.segment ? (segments.data.value?.find((s) => s.id === props.filter.segment)?.name ?? null) : null))

const request = computed<IdentifierExportRequest>(() => ({
  source: 'campaign', view: props.view, class: props.planningClass, reason: props.reason ?? null, runId: props.run.runId, ...props.filter,
}))
const subject = computed<ExportSubject>(() => ({
  source: 'campaign', view: props.view, class: props.planningClass, reason: props.reason ?? null,
  filter: { vendor: props.filter.vendor ?? null, model: props.filter.model ?? null, deviceType: props.filter.deviceType ?? null, segment: segment.value },
  asOfSequence: props.run.asOfSequence, asOfDate: props.run.asOfDate,
}))
</script>

<template>
  <Card v-if="can(Permission.LookupSubscriber) && run.hasNumbers" :title="title ?? t('screens.planning.theNumbers')">
    <p v-if="unavailable" class="text-xs text-[var(--c-text-secondary)]">{{ unavailable }}</p>
    <template v-else>
      <div v-if="canCampaign || $slots.default" class="mb-2 flex flex-wrap items-end justify-end gap-3">
        <div v-if="$slots.default" class="me-auto flex flex-wrap items-end gap-3"><slot /></div>
        <Button v-if="canCampaign" size="sm" variant="secondary" :disabled="(rows ?? listed) === 0" @click="requesting = true">{{ t('screens.planning.requestACampaignList') }}</Button>
      </div>
      <PlanningNumbers :view="view" :planning-class="planningClass" :reason="reason ?? null" :run="run.runId" :filter="filter" @total="listed = $event" />
    </template>
    <IdentifierExportDialog
      v-if="canCampaign" :open="requesting" :request="request" :subject="subject" :identifiers="['msisdn']"
      :rows="reason ? null : (rows ?? listed)" file-name="campaign.csv" @close="requesting = false"
    />
  </Card>
</template>
