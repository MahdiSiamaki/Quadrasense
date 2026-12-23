<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ExportSubject } from '@/api/identifierExports'
import { useSlots, type PlanningFilter, type PlanningRun } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import Notice from '@/design-system/Notice.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import NotesButton from '@/features/notes/NotesButton.vue'
import { serviceText } from '@/i18n/service'
import { formatDecimal, formatFull, formatPercent } from '@/lib/format'
import { CLASS_COLORS, classSeries } from './classes'
import PlanningBreakdown from './PlanningBreakdown.vue'
import PlanningNumbers from './PlanningNumbers.vue'
import PlanningTrendChart from './PlanningTrendChart.vue'

/**
 * NF-06 - the second SIM: of the numbers on a phone with two slots, whether our SIMs are in one or in both.
 *
 * It rests on knowing which two IMEIs are one phone (docs/discovery/08), so a phone whose second IMEI is not
 * known has a class of its own. One slot in use is not another operator's SIM: the slot may be empty, and the
 * operator's own files cannot tell the two apart. The page says so above the figures, not in a footnote.
 */
const props = defineProps<{ run: PlanningRun; filter: PlanningFilter; canExport: boolean; canOpenDevice: boolean }>()
const { t } = useI18n()
const { can } = useAuth()

const slots = useSlots(() => props.run.runId, () => props.filter, true)
const data = computed(() => slots.data.value ?? null)
const chosen = ref('one-slot')
const requesting = ref(false)

const label = (planningClass: string) => t(`slots.class.${planningClass}`)
const series = computed(() => classSeries('slots', data.value?.classes))
const canNumbers = computed(() => can(Permission.LookupSubscriber))
const canCampaign = computed(() => can(Permission.CampaignExport) && canNumbers.value)
const subject = computed<ExportSubject>(() => ({
  source: 'campaign', view: 'slots', class: chosen.value, reason: null,
  filter: { vendor: props.filter.vendor ?? null, model: props.filter.model ?? null, deviceType: props.filter.deviceType ?? null },
  asOfSequence: props.run.asOfSequence, asOfDate: props.run.asOfDate,
}))
const ratio = computed(() => (data.value?.phones ? data.value.phones.handsets / data.value.phones.phones : null))
</script>

<template>
  <div class="flex flex-col gap-4" :class="{ 'opacity-60': slots.isPlaceholderData.value }">
    <FilterResults :count="data?.built ? data.totalNumbers : undefined" :pending="slots.isPlaceholderData.value" :revision="slots.dataUpdatedAt.value" />
    <Notice v-if="slots.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
    <Notice v-else-if="data && !data.built">{{ t('slots.notBuilt') }}</Notice>
    <template v-else-if="data">
      <Notice>{{ t('slots.limit') }}</Notice>
      <!-- The class is the number's, by all its handsets: under a filter on iPhones one slot is another phone's. -->
      <p v-if="data.filtered" class="text-xs text-[var(--c-text-secondary)]">{{ t('screens.planning.narrowedToNumbersHoldingSuchAHandset') }}</p>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          v-for="c in data.classes" :key="c.class" type="button"
          class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)]"
          :class="chosen === c.class ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''"
          :aria-pressed="chosen === c.class" @click="chosen = c.class"
        >
          <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
            <span class="size-2 rounded-full" :style="{ background: `var(${CLASS_COLORS[c.class]})` }" aria-hidden="true" />
            {{ label(c.class) }}
          </p>
          <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(c.numbers) }}</p>
          <p class="tabular text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.planning.classFigures', { share: formatPercent(c.sharePercent), bindings: formatFull(c.bindings), handsets: formatFull(c.handsets) }) }}
          </p>
        </button>
      </div>

      <div class="grid items-start gap-3 lg:grid-cols-3">
        <Card class="lg:col-span-2" :title="t('screens.planning.numbersByClassPerPlanningRun')" :subtitle="t('slots.trendNote')">
          <template #actions><NotesButton /></template>
          <PlanningTrendChart
            v-if="!data.filtered && data.trend.length"
            :points="data.trend" :series="series" :unit="t('risk.rules.SharedImeiNumbers30.unit')"
          />
          <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">
            {{ data.filtered ? t('screens.planning.theTrendIsUnfilteredOnly') : t('screens.planning.noRunYet') }}
          </p>
        </Card>
        <Card :title="t('slots.phones')" :subtitle="t('slots.phonesNote')">
          <dl v-if="data.phones" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt class="flex items-center gap-1 text-[var(--c-text-secondary)]">
              <span>{{ t('slots.handsets') }}</span>
              <HelpTip article="binding" :label="t('slots.handsets')" :text="t('slots.handsetsHelp')" />
            </dt>
            <dd class="tabular text-end">{{ formatFull(data.phones.handsets) }}</dd>
            <dt class="text-[var(--c-text-secondary)]">{{ t('slots.physical') }}</dt>
            <dd class="tabular text-end font-semibold">{{ formatFull(data.phones.phones) }}</dd>
            <dt class="text-[var(--c-text-secondary)]">{{ t('slots.perPhone') }}</dt>
            <dd class="tabular text-end">{{ ratio === null ? '—' : formatDecimal(ratio, 2) }}</dd>
          </dl>
          <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.overview.notAvailable') }}</p>
        </Card>
      </div>

      <div v-for="n in data.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
        <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
        <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
      </div>

      <Card :title="t('screens.planning.whoHoldsWhat', { v0: label(chosen) })">
        <PlanningBreakdown
          view="slots" :planning-class="chosen" :run="run.runId" :filter="filter"
          :can-export="canExport" :can-open-device="canOpenDevice"
        />
      </Card>

      <Card v-if="canNumbers && run.hasNumbers" :title="t('screens.planning.theNumbers')">
        <div v-if="canCampaign" class="mb-2 flex justify-end">
          <Button size="sm" variant="secondary" @click="requesting = true">{{ t('screens.planning.requestACampaignList') }}</Button>
        </div>
        <PlanningNumbers view="slots" :planning-class="chosen" :run="run.runId" :filter="filter" />
      </Card>

      <IdentifierExportDialog
        v-if="canCampaign" :open="requesting" :request="{ source: 'campaign', view: 'slots', class: chosen, runId: run.runId, ...filter }"
        :subject="subject" :identifiers="['msisdn']" :rows="data.classes.find((c) => c.class === chosen)?.numbers ?? null"
        file-name="campaign.csv" @close="requesting = false"
      />
    </template>
    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
