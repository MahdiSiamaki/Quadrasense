<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useCase, useCaseExamples } from '@/api/cases'
import { checkLabel } from '@/api/quality'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import PaperPage from '@/design-system/PaperPage.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import { formatDecimal, formatFull } from '@/lib/format'
import { caseNumber } from './words'

/**
 * What the team that makes the daily files is given about a fault in them: what, since when, against what, how it is
 * known, examples and questions. Written from the case, so nobody copies figures into a letter by hand.
 *
 * The paper never carries a whole identifier. Whole rows are in a file of their own, asked for with a reason like every
 * file that names somebody.
 */
const { t } = useI18n()
const { user, can } = useAuth()
const route = useRoute()
const id = computed(() => Number(route.params['id']))
const one = useCase(id)
const examples = useCaseExamples(id)
const evidence = computed(() => (one.data.value?.evidence.source === 'quality' ? one.data.value.evidence : null))
const days = computed(() => evidence.value?.days ?? [])
const file = computed(() => `${caseNumber(id.value)}-examples.csv`)
const asking = ref(false)
</script>

<template>
  <PaperPage :back="{ label: caseNumber(id), to: `/cases/${id}` }" :title="t('evidence.title')" :number="caseNumber(id)" :ready="!!evidence && !!examples.data.value">
    <template #actions>
      <Button v-if="can(Permission.DataExport) && examples.data.value" @click="asking = true">{{ t('evidence.file') }}</Button>
    </template>
    <template #lead>
      <p class="mt-1 text-xs text-[var(--c-text-secondary)]">
        <I18nT keypath="paper.prepared" scope="global">
          <template #day><DateText :value="new Date().toISOString()" /></template>
          <template #person><bdi>{{ user?.displayName }}</bdi></template>
        </I18nT>
        <template v-if="evidence"> · <I18nT keypath="paper.through" scope="global"><template #day><DateText :value="evidence.asOf" /></template></I18nT></template>
      </p>
    </template>

    <AsyncBoundary :is-loading="one.isPending.value || examples.isPending.value" :is-error="one.isError.value || examples.isError.value" :error="one.error.value ?? examples.error.value" min-height="20rem" @retry="() => { one.refetch(); examples.refetch() }">
      <template v-if="evidence && examples.data.value">
        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('evidence.found') }}</h2>
          <p class="text-pretty">
            <I18nT keypath="evidence.foundText" scope="global" :plural="days.length">
              <template #check>{{ checkLabel(evidence.check) }}</template>
              <template #n>{{ formatFull(days.length) }}</template>
              <template #from><DateText :value="days[0]?.date" /></template>
              <template #to><DateText :value="days.at(-1)?.date" /></template>
            </I18nT>
          </p>
          <table class="w-full">
            <thead class="border-b text-xs text-[var(--c-text-secondary)] [&_th]:py-1.5 [&_th]:font-medium">
              <tr>
                <th scope="col" class="text-start">{{ t('cases.evidence.day') }}</th>
                <th scope="col" class="text-end">{{ t('cases.evidence.value') }}</th>
                <th scope="col" class="text-end">{{ t('cases.evidence.usual') }}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody class="divide-y border-b">
              <tr v-for="day in days" :key="day.date" class="tabular [&>td]:py-1.5">
                <td><DateText :value="day.date" /></td>
                <td class="text-end font-medium">{{ formatFull(day.value) }}</td>
                <td class="text-end">{{ formatFull(day.usual) }}</td>
                <td class="text-end">{{ t('cases.evidence.times', { n: formatDecimal(day.value / day.usual, 1) }) }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('evidence.how') }}</h2>
          <p class="text-pretty">{{ t(`evidence.howText.${evidence.check}`) }}</p>
          <p class="text-pretty">{{ t('evidence.usual') }}</p>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('evidence.examples') }}</h2>
          <p class="text-pretty">
            <I18nT keypath="evidence.examplesText" scope="global">
              <template #file><bdi dir="ltr" class="font-mono text-xs">{{ file }}</bdi></template>
              <template #n>{{ formatFull(examples.data.value.file) }}</template>
              <template #total>{{ formatFull(examples.data.value.total) }}</template>
            </I18nT>
          </p>
          <table class="w-full">
            <thead class="border-b text-xs text-[var(--c-text-secondary)] [&_th]:py-1.5 [&_th]:text-start [&_th]:font-medium">
              <tr>
                <th scope="col">{{ t('cases.evidence.day') }}</th>
                <th v-for="kind in ['msisdn', 'imsi', 'imei']" :key="kind" scope="col">{{ t(`dashboard.cards.risk.list.kind.${kind}`) }}</th>
              </tr>
            </thead>
            <tbody class="divide-y border-b">
              <tr v-for="(row, i) in examples.data.value.rows" :key="i" class="tabular [&>td]:py-1.5">
                <td><DateText :value="row.day" /></td>
                <td><IdentifierText :value="row.msisdn" /></td>
                <td><IdentifierText :value="row.imsi" /></td>
                <td><IdentifierText :value="row.imei" /></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('evidence.ask') }}</h2>
          <ol class="flex list-decimal flex-col gap-1.5 ps-5 text-pretty">
            <li><I18nT keypath="evidence.ask1" scope="global"><template #day><DateText :value="days[0]?.date" /></template></I18nT></li>
            <li>{{ t('evidence.ask2') }}</li>
            <li>{{ t('evidence.ask3') }}</li>
          </ol>
        </section>
      </template>
    </AsyncBoundary>
  </PaperPage>
  <IdentifierExportDialog
    v-if="evidence" :open="asking" :request="{ source: 'case', case: id }" :subject="{ source: 'case', case: id, check: evidence.check }"
    :identifiers="['msisdn', 'imsi', 'imei']" :rows="examples.data.value?.file ?? null" :file-name="file" @close="asking = false"
  />
</template>
