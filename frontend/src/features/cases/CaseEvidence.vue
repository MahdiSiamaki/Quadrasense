<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CaseEvidence } from '@/api/cases'
import { riskReason } from '@/api/risk'
import DateText from '@/design-system/DateText.vue'
import { formatDecimal, formatFull } from '@/lib/format'

/** What a case rests on, as it was on the day it was opened. */
defineProps<{ evidence: CaseEvidence }>()
const { t } = useI18n()
</script>

<template>
  <ul v-if="evidence.source === 'risk'" class="flex list-disc flex-col gap-1.5 ps-4 text-sm">
    <li v-for="reason in evidence.reasons" :key="reason.rule" class="text-pretty">{{ riskReason(reason) }}</li>
  </ul>
  <div v-else-if="evidence.source === 'quality'" class="relative overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="border-b text-xs text-[var(--c-text-secondary)]">
        <tr class="[&>th]:h-[2.25rem] [&>th]:font-medium">
          <th scope="col" class="text-start">{{ t('cases.evidence.day') }}</th>
          <th scope="col" class="text-end">{{ t('cases.evidence.value') }}</th>
          <th scope="col" class="text-end">{{ t('cases.evidence.usual') }}</th>
          <th scope="col" class="text-end" />
        </tr>
      </thead>
      <tbody class="divide-y">
        <tr v-for="day in evidence.days" :key="day.date" class="tabular h-[2.25rem]">
          <td><DateText :value="day.date" /></td>
          <td class="text-end">{{ formatFull(day.value) }}</td>
          <td class="text-end text-[var(--c-text-secondary)]">{{ formatFull(day.usual) }}</td>
          <td class="text-end text-xs text-[var(--c-text-secondary)]">{{ t('cases.evidence.times', { n: formatDecimal(day.value / day.usual, 1) }) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <dl v-else class="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-6 gap-y-3 [&_dd]:tabular-nums [&_dd]:text-base [&_dd]:font-medium [&_dt]:text-xs [&_dt]:text-[var(--c-text-muted)]">
    <template v-if="evidence.source === 'machineSim'">
      <div><dt>{{ t('cases.evidence.machine') }}</dt><dd><bdi>{{ evidence.machine }}</bdi></dd></div>
      <div><dt>{{ t('cases.evidence.phone') }}</dt><dd><bdi>{{ evidence.phone }}</bdi></dd></div>
      <div>
        <dt>{{ t('cases.evidence.since') }}</dt>
        <dd><DateText :value="evidence.since" /><span class="block text-xs font-normal text-[var(--c-text-secondary)]">{{ t('cases.evidence.stay', { n: formatFull(evidence.days) }, evidence.days) }}</span></dd>
      </div>
    </template>
    <div v-else-if="evidence.source === 'imeiClass'">
      <dt>{{ t('cases.evidence.sims') }}</dt>
      <dd>{{ formatFull(evidence.sims) }}<span v-if="evidence.limit !== null" class="block text-xs font-normal text-[var(--c-text-secondary)]">{{ t('cases.evidence.limit', { n: formatFull(evidence.limit) }) }}</span></dd>
    </div>
    <template v-else>
      <div><dt>{{ t('cases.evidence.bindings') }}</dt><dd>{{ formatFull(evidence.bindings) }}</dd></div>
      <div><dt>{{ t('cases.evidence.simsAll') }}</dt><dd>{{ formatFull(evidence.sims) }}</dd></div>
      <div><dt>{{ t('cases.evidence.handsets') }}</dt><dd>{{ formatFull(evidence.handsets) }}</dd></div>
      <div><dt>{{ t('cases.evidence.lastChange') }}</dt><dd><DateText :value="evidence.lastChange" /></dd></div>
    </template>
  </dl>
</template>
