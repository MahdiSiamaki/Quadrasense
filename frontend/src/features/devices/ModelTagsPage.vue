<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useDeleteTag, useModelTags, useSaveTag, useTagModels, type ModelTag } from '@/api/catalogue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import PasteList from '@/design-system/PasteList.vue'
import TextField from '@/design-system/TextField.vue'
import ConfirmDialog from '@/features/dashboard/components/ConfirmDialog.vue'
import NameDialog from '@/features/dashboard/components/NameDialog.vue'
import { formatFull } from '@/lib/format'
import { readPasted } from '@/lib/pasted'

/**
 * Our own tags (NF-09): what this operator knows about models and the GSMA record does not say. VoLTE is the case that asked
 * for it: whether a phone's VoLTE works here is known from tests on this network, never from the catalogue.
 *
 * A tag is given by hand on a model's page, or here from a list of TACs, with where the list comes from.
 */
const MOST = 5_000
const { t } = useI18n()
const list = useModelTags()
const save = useSaveTag()
const remove = useDeleteTag()
const give = useTagModels()

const editing = ref<ModelTag | 'new' | null>(null)
const deleting = ref<ModelTag | null>(null)
async function store(named: { name: string; description: string }) {
  try {
    await save.mutateAsync({ id: editing.value === 'new' ? undefined : editing.value!.id, name: named.name, meaning: named.description })
    editing.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}

const giving = ref<ModelTag | null>(null)
const text = ref('')
const source = ref('')
const replace = ref(false)
const pasted = computed(() => readPasted(text.value, (one) => /^\d{8}(?=\D|$|\d{6,8}$)/.exec(one.replace(/[\s-]/g, ''))?.[0] ?? null, (tac) => tac, MOST))
function openGive(tag: ModelTag) {
  text.value = source.value = ''
  replace.value = false
  give.reset()
  giving.value = tag
}
async function submit() {
  if (!giving.value || !pasted.value.values.length) return
  try {
    await give.mutateAsync({ id: giving.value.id, tacs: pasted.value.values, source: source.value.trim(), replace: replace.value })
    giving.value = null
  } catch {
    // Said in the dialog, which stays open.
  }
}
const columns = computed<DataColumn[]>(() => [
  { key: 'name', label: t('modelFilter.tag'), rowHeader: true }, { key: 'meaning', label: t('tags.meaning'), flexible: true }, { key: 'models', label: t('tags.models'), numeric: true },
  { key: 'bindings', label: t('dashboard.lens.units.bindings'), numeric: true }, { key: 'changed', label: t('tags.changed') }, { key: 'actions', label: t('screens.explorer.actions'), numeric: true },
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <PageHeader :title="t('tags.title')" article="devices" :help="t('tags.about')">
      <template #actions><Button variant="primary" @click="save.reset(); editing = 'new'">{{ t('tags.new') }}</Button></template>
    </PageHeader>
    <p class="max-w-3xl text-sm text-pretty text-[var(--c-text-secondary)]">{{ t('tags.about') }}</p>
    <AsyncBoundary :is-loading="list.isPending.value" :is-error="list.isError.value" :error="list.error.value" min-height="12rem" @retry="list.refetch()">
      <Card v-if="list.data.value" flush>
        <div class="relative overflow-x-auto">
          <DataTable :columns="columns" :label="t('tags.title')" :rows="list.data.value" :row-key="(x) => x.id" two-lines>
            <template #cell="{ row: x, column }">
              <RouterLink v-if="column.key === 'name'" :to="`/devices?tag=${x.id}`" class="font-medium text-[var(--c-accent)] hover:underline"><bdi>{{ x.name }}</bdi></RouterLink>
              <bdi v-else-if="column.key === 'meaning'" class="text-xs text-pretty text-[var(--c-text-secondary)]">{{ x.meaning }}</bdi>
              <template v-else-if="column.key === 'models'">{{ formatFull(x.models) }}</template>
              <template v-else-if="column.key === 'bindings'">{{ formatFull(x.bindings) }}</template>
              <span v-else-if="column.key === 'changed'" class="text-xs text-[var(--c-text-secondary)]">
                <I18nT keypath="segments.by" scope="global"><template #person><bdi>{{ x.changedBy }}</bdi></template><template #day><DateText :value="x.changedAt" /></template></I18nT>
              </span>
              <div v-else class="flex justify-end gap-1">
                <Button size="sm" @click="openGive(x)">{{ t('tags.add') }}</Button>
                <Button size="sm" variant="ghost" @click="save.reset(); editing = x">{{ t('actions.edit') }}</Button>
                <Button size="sm" variant="ghost" @click="deleting = x">{{ t('screens.roles.delete') }}</Button>
              </div>
            </template>
          </DataTable>
        </div>
      </Card>
    </AsyncBoundary>

    <NameDialog
      :open="editing !== null" :title="editing === 'new' ? t('tags.new') : t('actions.edit')" :description="t('tags.newText')" :initial-name="editing && editing !== 'new' ? editing.name : ''" :max-name="40" :max-description="200"
      :initial-description="editing && editing !== 'new' ? editing.meaning : ''" :submit-label="editing === 'new' ? t('tags.create') : t('actions.save')" :busy="save.isPending.value" :error="save.error.value" @close="editing = null" @submit="store"
    />
    <Modal :open="giving !== null" :title="t('tags.addTitle', { name: giving?.name ?? '' })" :busy="give.isPending.value" @close="giving = null" @submit="submit">
      <div class="flex flex-col gap-4 text-sm">
        <PasteList v-model="text" :label="t('tags.tacs')" :hint="t('tags.tacsHint', { n: formatFull(MOST) })" :pasted="pasted" :most="MOST" placeholder="35004012&#10;86453906" />
        <TextField v-model="source" :label="t('tags.source')" :placeholder="t('tags.sourceExample')" :maxlength="200" />
        <Checkbox v-model="replace" :label="t('tags.replace')" />
        <Notice v-if="give.isError.value" tone="danger">{{ (give.error.value as Error | null)?.message }}</Notice>
      </div>
      <template #actions>
        <Button variant="ghost" :disabled="give.isPending.value" @click="giving = null">{{ t('actions.cancel') }}</Button>
        <Button type="submit" variant="primary" :disabled="!pasted.values.length" :pending="give.isPending.value">{{ t('tags.give', { n: formatFull(pasted.values.length) }, pasted.values.length) }}</Button>
      </template>
    </Modal>
    <ConfirmDialog
      danger :open="deleting !== null" :title="t('tags.delete', { name: deleting?.name ?? '' })" :message="t('tags.deleteText', { n: formatFull(deleting?.models ?? 0) }, deleting?.models ?? 0)"
      :confirm-label="t('screens.roles.delete')" :cancel-label="t('actions.cancel')" @close="deleting = null" @confirm="remove.mutate(deleting!.id); deleting = null"
    />
  </div>
</template>
