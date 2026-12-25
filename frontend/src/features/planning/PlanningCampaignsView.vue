<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useCampaigns, type Campaign } from '@/api/campaigns'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { subjectText } from '@/features/exports/subject'
import { formatFull, formatSignedDecimal } from '@/lib/format'
import CampaignVerdict from './CampaignVerdict.vue'
import DoNotContactCard from './DoNotContactCard.vue'

/** Every campaign list that was taken out, and what came of it (NF-11). Counts only, so whoever sees Planning sees this. */
const { t } = useI18n()
const { canAny } = useAuth()
const campaigns = useCampaigns()
const LOOKS = [30, 90] as const
const columns = computed<DataColumn[]>(() => [
  { key: 'one', label: t('campaigns.one'), rowHeader: true },
  { key: 'started', label: t('campaigns.started'), nowrap: true },
  { key: 'contacted', label: t('campaigns.size'), numeric: true, nowrap: true },
  { key: 'held', label: t('campaigns.held'), numeric: true, nowrap: true },
  ...LOOKS.map((n) => ({ key: `after${n}`, label: t('campaigns.after', { n: formatFull(n) }, n), nowrap: true })),
])
const look = (c: Campaign, key: string) => c.looks.find((l) => `after${l.days}` === key)
</script>

<template>
  <Card :title="t('campaigns.title')" :subtitle="t('campaigns.subtitle')" flush>
    <div class="relative overflow-x-auto">
      <DataTable
        :columns="columns" :label="t('campaigns.title')" :rows="campaigns.data.value ?? []" :row-key="(c) => c.id" two-lines :empty-message="t('campaigns.none')"
        :loading="campaigns.isPending.value" :failed="campaigns.isError.value" :error="campaigns.error.value" @retry="campaigns.refetch()"
      >
        <template #cell="{ row: c, column }">
          <template v-if="column.key === 'one'">
            <RouterLink :to="`/planning/campaigns/${c.id}`" class="font-medium text-[var(--c-accent)] hover:underline"><bdi>{{ c.purpose }}</bdi></RouterLink>
            <p class="text-2xs font-normal text-[var(--c-text-muted)]">{{ subjectText(c.subject) }}</p>
          </template>
          <DateText v-else-if="column.key === 'started'" :value="c.startedAt" />
          <template v-else-if="column.key === 'contacted'">{{ formatFull(c.contacted) }}</template>
          <template v-else-if="column.key === 'held'">{{ c.heldBack ? formatFull(c.heldBack) : '—' }}</template>
          <template v-else-if="look(c, column.key)">
            <div v-if="look(c, column.key)!.results" class="py-1.5">
              <p class="tabular mb-0.5 font-medium">{{ t('campaigns.points', { n: formatSignedDecimal(look(c, column.key)!.results![0]!.difference, 1) }) }}</p>
              <CampaignVerdict :result="look(c, column.key)!.results![0]!" />
            </div>
            <I18nT v-else keypath="campaigns.due" tag="span" scope="global" class="text-[var(--c-text-muted)]"><template #day><DateText :value="look(c, column.key)!.day" /></template></I18nT>
          </template>
          <span v-else-if="column.key === 'after30'" class="text-[var(--c-text-muted)]">{{ t('campaigns.noGroup') }}</span>
        </template>
      </DataTable>
    </div>
  </Card>
  <DoNotContactCard v-if="canAny(Permission.CampaignExport, Permission.CampaignApprove)" />
</template>
