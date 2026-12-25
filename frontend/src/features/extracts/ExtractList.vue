<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { extractNumber, useExtracts } from '@/api/extracts'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'

/** Every extract ever issued, newest first, each as it was handed over. */
const { t } = useI18n()
const list = useExtracts()
const columns = computed<DataColumn[]>(() => [
  { key: 'number', label: t('extracts.number'), rowHeader: true, nowrap: true },
  { key: 'about', label: t('extracts.about') },
  { key: 'why', label: t('extracts.purpose') },
  { key: 'askedBy', label: t('extracts.askedBy') },
  { key: 'issued', label: t('extracts.issued') },
])
</script>

<template>
  <AsyncBoundary
    :is-loading="list.isPending.value" :is-error="list.isError.value" :error="list.error.value" min-height="8rem"
    :is-empty="list.data.value?.extracts.length === 0" :empty-message="t('extracts.none')" @retry="list.refetch()"
  >
    <Card v-if="list.data.value" flush>
      <div class="relative overflow-x-auto">
        <DataTable :columns="columns" :label="t('extracts.many')" :rows="list.data.value.extracts" :row-key="(e) => e.id" compact two-lines>
          <template #cell="{ row: e, column }">
            <RouterLink v-if="column.key === 'number'" :to="`/extracts/${e.id}`" class="font-medium text-[var(--c-accent)] hover:underline"><bdi dir="ltr">{{ extractNumber(e.id) }}</bdi></RouterLink>
            <template v-else-if="column.key === 'about'">
              <span class="tabular"><IdentifierText :value="e.value" :kind="e.kind" /></span>
              <span class="block text-2xs text-[var(--c-text-muted)]">{{ t(`dashboard.cards.risk.list.kind.${e.kind}`) }}</span>
            </template>
            <template v-else-if="column.key === 'why'">
              {{ t(`extracts.purposes.${e.purpose}`) }}
              <bdi class="block w-fit text-2xs text-[var(--c-text-muted)]">{{ e.reference }}</bdi>
            </template>
            <bdi v-else-if="column.key === 'askedBy'">{{ e.askedBy }}</bdi>
            <template v-else>
              <bdi>{{ e.issuedBy }}</bdi>
              <span class="block text-2xs text-[var(--c-text-muted)]"><DateText :value="e.issuedAt" as="datetime" /></span>
            </template>
          </template>
        </DataTable>
      </div>
    </Card>
  </AsyncBoundary>
</template>
