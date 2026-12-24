<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useWhoLooked, type WhoLooked } from '@/api/reading'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Notice from '@/design-system/Notice.vue'
import Search from '@/design-system/Search.vue'
import { readIdentifier } from '@/features/explorer/identifier'
import { formatFull } from '@/lib/format'

/** "Who looked at my number?" - asked with the number in hand, because the log cannot give one back. */
defineProps<{ since: string | undefined }>()
const { t } = useI18n()
const text = ref('')
const ask = useWhoLooked()
const asked = ref<string | null>(null)
const found = ref<WhoLooked | null>(null)
const read = computed(() => readIdentifier(text.value, 'auto'))
const wrong = computed(() => (read.value.ok ? (read.value.resolved.prefix ? t('reading.whole') : null) : read.value.problem))
const columns = computed<DataColumn[]>(() => [
  { key: 'at', label: t('screens.audit.when'), nowrap: true },
  { key: 'person', label: t('screens.audit.who'), rowHeader: true },
  { key: 'action', label: t('screens.audit.action') },
  { key: 'ip', label: t('dashboard.catalogue.about.source') },
])
async function look() {
  if (!read.value.ok || wrong.value) return
  const { kind, value } = read.value.resolved
  found.value = await ask.mutateAsync({ kind, value }).catch(() => null)
  asked.value = found.value ? value : null
}
</script>

<template>
  <Card :title="t('reading.whoTitle')" :subtitle="t('reading.whoText')" flush>
    <form class="flex flex-wrap items-start gap-3 px-4 py-3" @submit.prevent="look">
      <Field v-slot="{ control }" class="w-full max-w-sm" :label="t('reading.identifier')" :error="wrong">
        <Search v-bind="control" v-model="text" dir="ltr" inputmode="numeric" @clear="(found = null), (asked = null)" />
      </Field>
      <Button type="submit" class="mt-[1.375rem]" :disabled="!read.ok || !!wrong" :pending="ask.isPending.value">{{ t('reading.look') }}</Button>
    </form>
    <Notice v-if="ask.isError.value" tone="danger" class="mx-4 mb-3">{{ (ask.error.value as Error | null)?.message }}</Notice>
    <template v-if="found && asked">
      <p class="border-t px-4 py-2.5 text-sm">
        <I18nT :keypath="found.total ? 'reading.answer' : 'reading.nobody'" scope="global" :plural="found.total">
          <template #n><strong>{{ formatFull(found.total) }}</strong></template>
          <template #identifier><IdentifierText :value="asked" /></template>
          <template #day><DateText :value="found.since" /></template>
        </I18nT>
      </p>
      <DataTable
        v-if="found.total" class="border-t" :columns="columns" :rows="found.entries" :row-key="(_, i) => i" :label="t('reading.whoTitle')"
      >
        <template #cell="{ row, column }">
          <DateText v-if="column.key === 'at'" :value="row.at" as="datetime" />
          <bdi v-else-if="column.key === 'person'">{{ row.person.name }}</bdi>
          <bdi v-else-if="column.key === 'action'" dir="ltr">{{ row.action }}</bdi>
          <IdentifierText v-else :value="row.sourceIp ?? '—'" />
        </template>
      </DataTable>
    </template>
    <p v-if="since" class="border-t px-4 py-2.5 text-xs text-[var(--c-text-secondary)]">
      <I18nT keypath="reading.fingerprint" scope="global"><template #day><DateText :value="since" /></template></I18nT>
    </p>
  </Card>
</template>
