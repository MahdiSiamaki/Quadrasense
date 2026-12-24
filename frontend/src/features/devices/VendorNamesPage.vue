<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNameVendor, useVendorNames, type VendorName } from '@/api/catalogue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import Pagination from '@/design-system/Pagination.vue'
import Search from '@/design-system/Search.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { formatFull } from '@/lib/format'

/**
 * The one name each GSMA maker is counted under (IM-07). Samsung is registered under six names; without this table it would
 * be six vendors. It was a file only a developer could change, so new spellings stayed vendors of their own.
 *
 * A name moves counts everywhere, so what it moves is shown before it is saved, and it takes effect with the next rebuild
 * of the counts: never in the middle of a day, where two pages would say different things.
 */
const { t } = useI18n()
const list = useVendorNames()
const nameIt = useNameVendor()
const all = computed(() => list.data.value ?? [])
const show = ref<'without' | 'all'>('without')
const SHOW = computed(() => [
  { value: 'without' as const, label: t('vendorNames.without', { n: formatFull(all.value.filter((v) => !v.vendor).length) }) },
  { value: 'all' as const, label: t('vendorNames.all', { n: formatFull(all.value.length) }) },
])
const words = ref('')
const page = ref(1)
const PAGE = 25
const rows = computed(() => all.value.filter((v) => (show.value === 'all' || !v.vendor) && `${v.maker} ${v.vendor ?? ''}`.toLowerCase().includes(words.value.trim().toLowerCase())))
const vendors = computed(() => [...new Set(all.value.map((v) => v.vendor).filter((v): v is string => !!v))].sort())

const naming = ref<VendorName | null>(null)
const name = ref('')
function open(v: VendorName) {
  naming.value = v
  name.value = v.next ? (v.next.vendor ?? '') : (v.vendor ?? '')
  nameIt.reset()
}
/** Which vendors gain and lose by it: the one it leaves, the one it joins. */
const moves = computed(() => {
  const v = naming.value
  const to = name.value.trim()
  if (!v || to === (v.vendor ?? '')) return []
  const total = (vendor: string) => all.value.filter((x) => (x.vendor ?? x.maker) === vendor).reduce((sum, x) => sum + x.bindings, 0)
  return [{ vendor: v.vendor ?? v.maker, by: -v.bindings }, { vendor: to || v.maker, by: v.bindings }].map((m) => ({ vendor: m.vendor, before: total(m.vendor), after: total(m.vendor) + m.by }))
})
async function submit() {
  if (!naming.value || !moves.value.length) return
  try {
    await nameIt.mutateAsync({ maker: naming.value.maker, vendor: name.value.trim() || null })
    naming.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}
const columns = computed<DataColumn[]>(() => [
  { key: 'maker', label: t('vendorNames.maker'), rowHeader: true }, { key: 'vendor', label: t('vendorNames.vendor') }, { key: 'models', label: t('segments.models'), numeric: true, nowrap: true },
  { key: 'bindings', label: t('dashboard.lens.units.bindings'), numeric: true, nowrap: true }, { key: 'actions', label: t('screens.explorer.actions'), numeric: true },
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('vendorNames.title')" article="devices" :help="t('vendorNames.about')" />
    <p class="max-w-3xl text-sm text-pretty text-[var(--c-text-secondary)]">{{ t('vendorNames.about') }}</p>
    <AsyncBoundary :is-loading="list.isPending.value" :is-error="list.isError.value" :error="list.error.value" min-height="12rem" @retry="list.refetch()">
      <Card flush>
        <header class="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SegmentedControl :model-value="show" :options="SHOW" :label="t('filterBar.show')" @update:model-value="show = $event; page = 1" />
          <Search v-model="words" outer-class="ms-auto w-72" :aria-label="t('vendorNames.search')" :placeholder="t('vendorNames.search')" @update:model-value="page = 1" />
        </header>
        <div class="relative overflow-x-auto">
          <DataTable :columns="columns" :label="t('vendorNames.title')" :rows="rows.slice((page - 1) * PAGE, page * PAGE)" :row-key="(v) => v.maker" compact>
            <template #cell="{ row: v, column }">
              <bdi v-if="column.key === 'maker'">{{ v.maker }}</bdi>
              <template v-else-if="column.key === 'vendor'">
                <bdi v-if="v.vendor">{{ v.vendor }}</bdi><span v-else class="text-[var(--c-text-muted)]">{{ t('vendorNames.own') }}</span>
                <StatusBadge v-if="v.next" compact tone="warning" class="ms-2">{{ t('vendorNames.waiting', { vendor: v.next.vendor ?? v.maker }) }}</StatusBadge>
              </template>
              <template v-else-if="column.key === 'models'">{{ formatFull(v.models) }}</template>
              <template v-else-if="column.key === 'bindings'">{{ formatFull(v.bindings) }}</template>
              <Button v-else size="sm" @click="open(v)">{{ t('vendorNames.change') }}</Button>
            </template>
          </DataTable>
        </div>
        <Pagination v-if="rows.length > PAGE" :page="page" :page-size="PAGE" :total="rows.length" :loading="false" @update:page="page = $event" />
      </Card>
    </AsyncBoundary>
    <Modal :open="naming !== null" :title="t('vendorNames.changeTitle', { maker: naming?.maker ?? '' })" :busy="nameIt.isPending.value" @close="naming = null" @submit="submit">
      <div class="flex flex-col gap-4 text-sm">
        <Field v-slot="{ control }" :label="t('vendorNames.name')" :hint="t('vendorNames.nameHint')">
          <FieldInput v-bind="control" v-model="name" dir="auto" list="vendor-names" autocomplete="off" maxlength="80" />
          <datalist id="vendor-names"><option v-for="v in vendors" :key="v" :value="v" /></datalist>
        </Field>
        <section v-if="moves.length">
          <h3 class="mb-1 text-xs font-medium">{{ t('vendorNames.moves') }}</h3>
          <DataTable :label="t('vendorNames.moves')" :rows="moves" :row-key="(m) => m.vendor" compact>
            <template #headers><th scope="col" class="font-medium">{{ t('vendorNames.name') }}</th><th scope="col" class="text-end font-medium">{{ t('vendorNames.before') }}</th><th scope="col" class="text-end font-medium">{{ t('vendorNames.after') }}</th></template>
            <template #cells="{ row: m }"><th scope="row" class="text-start font-normal"><bdi>{{ m.vendor }}</bdi></th><td class="tabular text-end">{{ formatFull(m.before) }}</td><td class="tabular text-end font-medium">{{ formatFull(m.after) }}</td></template>
          </DataTable>
        </section>
        <p class="text-xs text-pretty text-[var(--c-text-secondary)]">{{ t('vendorNames.when') }}</p>
        <Notice v-if="nameIt.isError.value" tone="danger">{{ (nameIt.error.value as Error | null)?.message }}</Notice>
      </div>
      <template #actions>
        <Button variant="ghost" :disabled="nameIt.isPending.value" @click="naming = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="primary" :disabled="!moves.length" :pending="nameIt.isPending.value">{{ t('vendorNames.save') }}</Button>
      </template>
    </Modal>
  </div>
</template>
