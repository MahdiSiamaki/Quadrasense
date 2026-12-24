<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useCampaign } from '@/api/campaigns'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { subjectText } from '@/features/exports/subject'
import { formatDecimal, formatFull, formatPercent, formatSignedDecimal } from '@/lib/format'
import CampaignVerdict from './CampaignVerdict.vue'

/**
 * One campaign: its list, and the two groups beside each other after 30 and after 90 days (NF-11). The first line of each
 * table is what the campaign was for; the others say what else moved. Each difference is said with its range, and with the
 * verdict the range allows, so that a list too small to tell is never read as a campaign that did nothing.
 */
const { t } = useI18n()
const route = useRoute()
const campaign = useCampaign(() => Number(route.params['id']))
const data = computed(() => campaign.data.value)
const columns = computed<DataColumn[]>(() => [
  { key: 'measure', label: t('campaigns.measure'), rowHeader: true, flexible: true },
  { key: 'contacted', label: t('campaigns.size'), numeric: true },
  { key: 'held', label: t('campaigns.held'), numeric: true },
  { key: 'difference', label: t('campaigns.difference'), numeric: true, nowrap: true },
  { key: 'verdict', label: t('dashboard.cards.risk.list.column.status') },
])
const facts = computed(() => (data.value ? [
  { key: 'size', label: t('campaigns.size'), text: formatFull(data.value.contacted) },
  { key: 'held', label: t('campaigns.held'), text: formatFull(data.value.heldBack) },
  { key: 'out', label: t('campaigns.leftOut'), text: formatFull(data.value.leftOut) },
] : []))
</script>

<template>
  <PageHeader fresh :title="data?.purpose ?? t('pages.campaign')" article="campaigns" :parent="{ label: t('campaigns.tab'), to: '/planning?tab=campaigns' }" />
  <AsyncBoundary :is-loading="campaign.isPending.value" :is-error="campaign.isError.value" :error="campaign.error.value" min-height="20rem" @retry="campaign.refetch()">
    <div v-if="data" class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="flex flex-col gap-5">
        <Notice v-if="!data.heldBack">{{ t('campaigns.notHeld') }}</Notice>
        <Card v-for="look in data.looks" :key="look.days" :title="t('campaigns.after', { n: formatFull(look.days) }, look.days)" flush>
          <template v-if="look.results" #subtitle><DateText :value="look.day" /></template>
          <div v-if="look.results" class="relative overflow-x-auto">
            <DataTable :columns="columns" :label="t('campaigns.after', { n: formatFull(look.days) }, look.days)" :rows="look.results" :row-key="(r) => r.measure" two-lines>
              <template #cell="{ row: r, column }">
                <span v-if="column.key === 'measure'" :class="r === look.results[0] ? 'font-medium' : 'font-normal'">{{ t(`campaigns.measures.${r.measure}`) }}</span>
                <template v-else-if="column.key === 'contacted'">{{ formatPercent(r.contacted) }}</template>
                <template v-else-if="column.key === 'held'">{{ formatPercent(r.held) }}</template>
                <template v-else-if="column.key === 'difference'">
                  <p class="font-medium">{{ formatSignedDecimal(r.difference, 1) }}</p>
                  <p class="text-2xs text-[var(--c-text-muted)]">{{ t('campaigns.range', { low: formatSignedDecimal(r.low, 1), high: formatSignedDecimal(r.high, 1) }) }}</p>
                </template>
                <CampaignVerdict v-else :result="r" />
              </template>
            </DataTable>
            <p v-if="data.least !== null && look.results.some((r) => r.verdict === 'few')" class="border-t px-4 py-2 text-xs text-pretty text-[var(--c-text-secondary)]">
              {{ t('campaigns.few', { n: formatFull(data.heldBack), points: formatDecimal(data.least, 1) }) }}
            </p>
          </div>
          <p v-else class="px-4 py-6 text-center text-xs text-[var(--c-text-muted)]">
            <I18nT keypath="campaigns.dueText" scope="global"><template #day><DateText :value="look.day" /></template></I18nT>
          </p>
        </Card>
      </div>
      <div class="flex flex-col gap-5">
        <Card :title="t('campaigns.facts')">
          <p class="text-sm text-pretty">{{ subjectText(data.subject) }}</p>
          <dl class="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-xs [&_dt]:text-[var(--c-text-secondary)]">
            <dt>{{ t('campaigns.started') }}</dt><dd class="text-end"><DateText :value="data.startedAt" /></dd>
            <template v-for="f in facts" :key="f.key"><dt>{{ f.label }}</dt><dd class="tabular text-end">{{ f.text }}</dd></template>
            <dt>{{ t('screens.planning.askedBy') }}</dt><dd class="text-end"><bdi>{{ data.requestedBy }}</bdi></dd>
            <dt>{{ t('campaigns.approvedBy') }}</dt><dd class="text-end"><bdi>{{ data.approvedBy }}</bdi></dd>
          </dl>
        </Card>
        <Card v-if="data.heldBack" :title="t('campaigns.how')">
          <ul class="list-disc space-y-1.5 ps-4 text-xs text-pretty text-[var(--c-text-secondary)]"><li v-for="n in 4" :key="n">{{ t(`campaigns.how${n}`) }}</li></ul>
        </Card>
      </div>
    </div>
  </AsyncBoundary>
</template>
