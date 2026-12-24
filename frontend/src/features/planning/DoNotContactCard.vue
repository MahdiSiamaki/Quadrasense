<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useAddDoNotContact, useCheckDoNotContact, useDoNotContact, useRemoveDoNotContact } from '@/api/campaigns'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import PasteList from '@/design-system/PasteList.vue'
import TextField from '@/design-system/TextField.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { readIdentifier } from '@/features/explorer/identifier'
import { formatFull } from '@/lib/format'
import { readPasted } from '@/lib/pasted'

/**
 * Numbers no campaign list includes (NF-11). They are added in lots and never listed back: one number can be checked, which
 * is a lookup like any other. Adding protects people, so whoever asks for campaign lists may; taking off needs an approver.
 */
const { t } = useI18n()
const { can } = useAuth()
const list = useDoNotContact(true)
const add = useAddDoNotContact()
const check = useCheckDoNotContact()
const remove = useRemoveDoNotContact()

const MOST = 10_000
function number(text: string): string | null {
  const r = readIdentifier(text, 'msisdn')
  return r.ok && !r.resolved.prefix ? r.resolved.value : null
}
const text = ref('')
const why = ref('')
const pasted = computed(() => readPasted(text.value, number, (n) => n, MOST))
const adding = ref(false)
function open() { add.reset(); text.value = ''; why.value = ''; adding.value = true }
async function submit() {
  if (await add.mutateAsync({ numbers: pasted.value.values, why: why.value.trim() }).catch(() => null)) adding.value = false
}

const checking = ref(false)
const one = ref('')
function ask() { check.reset(); remove.reset(); one.value = ''; checking.value = true }
const asked = computed(() => number(one.value))
async function takeOff() {
  if (!asked.value) return
  await remove.mutateAsync(asked.value).catch(() => null)
  if (!remove.isError.value) check.mutate(asked.value)
}
const columns = computed<DataColumn[]>(() => [
  { key: 'day', label: t('doNotContact.day'), nowrap: true },
  { key: 'count', label: t('doNotContact.count'), numeric: true },
  { key: 'why', label: t('doNotContact.why'), flexible: true },
  { key: 'by', label: t('doNotContact.by') },
])
</script>

<template>
  <Card :title="t('doNotContact.title')" :subtitle="list.data.value ? t('doNotContact.text', { n: formatFull(list.data.value.total) }, list.data.value.total) : undefined" flush>
    <template #actions>
      <Button v-if="can(Permission.LookupSubscriber)" size="sm" variant="ghost" @click="ask">{{ t('doNotContact.check') }}</Button>
      <Button v-if="can(Permission.CampaignExport)" size="sm" @click="open">{{ t('doNotContact.add') }}</Button>
    </template>
    <div class="relative overflow-x-auto">
      <DataTable
        :columns="columns" :label="t('doNotContact.title')" :rows="list.data.value?.lots ?? []" :row-key="(l) => l.id"
        :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" :empty-message="t('doNotContact.none')" @retry="list.refetch()"
      >
        <template #cell="{ row: l, column }">
          <DateText v-if="column.key === 'day'" :value="l.day" />
          <template v-else-if="column.key === 'count'">{{ formatFull(l.count) }}</template>
          <bdi v-else-if="column.key === 'why'">{{ l.why }}</bdi>
          <bdi v-else>{{ l.by }}</bdi>
        </template>
      </DataTable>
    </div>
  </Card>

  <Modal :open="adding" :title="t('doNotContact.add')" :description="t('doNotContact.addText')" :busy="add.isPending.value" @close="adding = false" @submit="submit">
    <div class="flex flex-col gap-4">
      <PasteList v-model="text" :label="t('doNotContact.numbers')" :hint="t('doNotContact.numbersHint', { n: formatFull(MOST) })" :pasted="pasted" :most="MOST" :rows="6" />
      <Field v-slot="{ control }" :label="t('doNotContact.why')" required>
        <FieldInput v-bind="control" v-model="why" dir="auto" :maxlength="200" :placeholder="t('doNotContact.example')" />
      </Field>
      <Notice v-if="add.isError.value" tone="danger">{{ (add.error.value as Error | null)?.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="add.isPending.value" @click="adding = false">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="add.isPending.value" :disabled="!pasted.values.length || !!pasted.over || why.trim().length < 3">{{ t('doNotContact.add') }}</Button>
    </template>
  </Modal>

  <Modal :open="checking" :title="t('doNotContact.check')" size="sm" :busy="check.isPending.value" @close="checking = false" @submit="asked && check.mutate(asked)">
    <div class="flex flex-col gap-4">
      <TextField v-model="one" latin autofocus inputmode="tel" :label="t('screens.devices.number')" @update:model-value="check.reset()" />
      <Notice v-if="check.isError.value || remove.isError.value" tone="danger">{{ ((check.error.value ?? remove.error.value) as Error | null)?.message }}</Notice>
      <Notice v-else-if="check.data.value" :tone="check.data.value.on ? 'warning' : 'info'">
        <I18nT v-if="check.data.value.on" keypath="doNotContact.since" tag="p" scope="global">
          <template #day><DateText :value="check.data.value.since!" /></template><template #why><bdi>{{ check.data.value.why }}</bdi></template>
        </I18nT>
        <template v-else>{{ t('doNotContact.notOn') }}</template>
        <template v-if="check.data.value.on && can(Permission.CampaignApprove)" #action>
          <Button size="sm" :pending="remove.isPending.value" @click="takeOff">{{ t('doNotContact.takeOff') }}</Button>
        </template>
      </Notice>
    </div>
    <template #actions>
      <Button variant="ghost" @click="checking = false">{{ t('common.close') }}</Button>
      <Button type="submit" variant="primary" :pending="check.isPending.value" :disabled="!asked">{{ t('screens.explorer.lookUp') }}</Button>
    </template>
  </Modal>
</template>
