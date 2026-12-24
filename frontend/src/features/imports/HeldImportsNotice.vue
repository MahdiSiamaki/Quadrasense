<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { HeldImport } from '@/api/imports'
import DateText from '@/design-system/DateText.vue'
import Notice from '@/design-system/Notice.vue'
import { formatFull } from '@/lib/format'
import { useHeldImports } from './useImportQueries'

/** Files the gate stopped (NF-20): named where a person looks for a missing day, with the way to the comparison. */
const { t } = useI18n()
const held = useHeldImports()

const rows = (file: HeldImport) => file.measures.find((m) => m.measure === 'rows')
</script>

<template>
  <Notice v-if="held.data.value?.length" tone="warning">
    <p class="text-sm font-semibold">
      {{ t('importGate.waiting', { n: formatFull(held.data.value.length) }, held.data.value.length) }}
    </p>
    <ul class="mt-1 divide-y">
      <li v-for="file in held.data.value" :key="file.jobId" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5">
        <div class="min-w-0 text-sm">
          <p class="wrap-anywhere"><bdi>{{ file.originalFileName }}</bdi></p>
          <p class="text-xs text-[var(--c-text-secondary)]">
            <I18nT v-if="rows(file)" keypath="importGate.rowsAgainst" scope="global">
              <template #n>{{ formatFull(rows(file)!.value) }}</template>
              <template #usual>{{ formatFull(rows(file)!.usual) }}</template>
            </I18nT>
            <template v-if="file.waitingBehind"> · {{ t('importGate.behind', { n: formatFull(file.waitingBehind) }, file.waitingBehind) }}</template>
          </p>
        </div>
        <RouterLink :to="`/imports/${file.jobId}`" class="inline-flex min-h-6 items-center text-sm font-medium text-[var(--c-accent)] hover:underline">
          <span><I18nT keypath="importGate.decideDay" scope="global"><template #day><DateText :value="file.businessDate" /></template></I18nT></span>
        </RouterLink>
      </li>
    </ul>
  </Notice>
</template>
