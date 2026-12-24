<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { extractNumber, useExtract } from '@/api/extracts'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import PaperPage from '@/design-system/PaperPage.vue'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'

/**
 * One identifier's whole record, for somebody outside this system to file: numbered, signed, and saying what it does not
 * say. The same page every time it is opened - it is kept as it was issued (api/extracts.ts).
 */
const { t } = useI18n()
const route = useRoute()
const id = computed(() => Number(route.params['id']))
const one = useExtract(id)
const data = computed(() => one.data.value)
const COUNTS = ['numbers', 'sims', 'handsets'] as const
</script>

<template>
  <PaperPage :back="{ label: t('extracts.many'), to: '/settings/identifier-exports?tab=extracts' }" :title="t('extracts.title')" :number="extractNumber(id)" :ready="!!data">
    <template #lead>
      <p v-if="data" class="mt-1 text-xs text-[var(--c-text-secondary)]">
        <I18nT keypath="extracts.issuedBy" scope="global">
          <template #day><DateText :value="data.issuedAt" as="datetime" /></template>
          <template #person><bdi>{{ data.issuedBy }}</bdi></template>
        </I18nT>
      </p>
    </template>
    <AsyncBoundary :is-loading="one.isPending.value" :is-error="one.isError.value" :error="one.error.value" min-height="20rem" @retry="one.refetch()">
      <template v-if="data">
        <section>
          <dl class="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 [&_dt]:text-[var(--c-text-secondary)]">
            <dt>{{ t(`dashboard.cards.risk.list.kind.${data.kind}`) }}</dt>
            <dd class="tabular text-base font-semibold"><IdentifierText :value="data.value" :kind="data.kind" /></dd>
            <dt>{{ t('extracts.purpose') }}</dt>
            <dd>{{ t(`extracts.purposes.${data.purpose}`) }}, <bdi>{{ data.reference }}</bdi></dd>
            <dt>{{ t('extracts.askedBy') }}</dt>
            <dd><bdi>{{ data.askedBy }}</bdi></dd>
            <dt>{{ t('extracts.covers') }}</dt>
            <dd><DateText :value="data.dataFrom" :to="data.dataThrough" /></dd>
          </dl>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('extracts.summary') }}</h2>
          <dl class="grid grid-cols-3 gap-4 rounded-[var(--radius-md)] border p-3">
            <div v-for="key in COUNTS" :key="key">
              <dt class="text-xs text-[var(--c-text-secondary)]">{{ t({ numbers: 'dashboard.widget.options.numbers', sims: 'dashboard.cards.risk.deviceTypes.unit.sims', handsets: 'screens.explorer.handsetsIMEIs' }[key]) }}</dt>
              <dd class="tabular text-lg font-semibold">{{ formatFull(data[key]) }}</dd>
            </div>
          </dl>
        </section>

        <section class="flex flex-col gap-2 break-inside-auto!">
          <h2 class="text-base font-semibold">{{ t('extracts.history') }}</h2>
          <p class="text-pretty">{{ t('extracts.historyText') }}</p>
          <table class="w-full text-xs">
            <thead class="border-b text-[var(--c-text-secondary)] [&_th]:py-1.5 [&_th]:pe-3 [&_th]:text-start [&_th]:font-medium">
              <tr>
                <th scope="col">{{ t('screens.explorer.msisdn') }}</th>
                <th scope="col">{{ t('screens.devices.imsi') }}</th>
                <th scope="col">{{ t('dashboard.cards.risk.list.kind.imei') }}</th>
                <th scope="col">{{ t('extracts.from') }}</th>
                <th scope="col">{{ t('extracts.to') }}</th>
              </tr>
            </thead>
            <tbody class="divide-y border-b">
              <tr v-for="(row, i) in data.rows" :key="i" class="tabular align-top [&>td]:py-1.5 [&>td]:pe-3">
                <td class="whitespace-nowrap"><IdentifierText :value="row.msisdn" kind="msisdn" /></td>
                <td class="whitespace-nowrap"><IdentifierText :value="row.imsi" kind="imsi" /></td>
                <td>
                  <span class="whitespace-nowrap"><IdentifierText :value="row.imei" kind="imei" /></span>
                  <bdi v-if="deviceName(row.brand, row.model)" class="block text-2xs text-[var(--c-text-secondary)]">{{ deviceName(row.brand, row.model) }}</bdi>
                </td>
                <td>
                  <DateText v-if="row.from" :value="row.from" />
                  <I18nT v-else keypath="extracts.before" scope="global"><template #day><DateText :value="data.dataFrom" /></template></I18nT>
                </td>
                <td><DateText v-if="row.to" :value="row.to" /><template v-else>{{ t('extracts.now') }}</template></td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="flex flex-col gap-2">
          <h2 class="text-base font-semibold">{{ t('extracts.limits') }}</h2>
          <ul class="flex list-disc flex-col gap-1 ps-5 text-xs text-pretty">
            <li>{{ t('extracts.limit1') }}</li>
            <li><I18nT keypath="extracts.limit2" scope="global"><template #day><DateText :value="data.dataFrom" /></template></I18nT></li>
            <li>{{ t('extracts.limit3') }}</li>
          </ul>
        </section>

        <section class="mt-6 grid grid-cols-2 gap-10 text-xs text-[var(--c-text-secondary)]">
          <p class="border-t pt-1.5">{{ t('extracts.signature') }}</p>
          <p class="border-t pt-1.5">{{ t('extracts.stamp') }}</p>
        </section>
      </template>
    </AsyncBoundary>
  </PaperPage>
</template>
