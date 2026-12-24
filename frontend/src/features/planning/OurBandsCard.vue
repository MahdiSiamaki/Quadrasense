<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveOurBands } from '@/api/planning'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import Modal from '@/design-system/Modal.vue'
import Notice from '@/design-system/Notice.vue'
import TextField from '@/design-system/TextField.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'

/**
 * The operator's own LTE and 5G bands (IM-14). They were a setting of the server that nobody had filled in, so nothing on
 * this page was matched against the network. Whoever keeps the catalogue enters them here, and every delivery follows at once.
 */
const props = defineProps<{ lte: number[]; nr: number[] }>()
const { t } = useI18n()
const { can } = useAuth()
const save = useSaveOurBands()
const editing = ref(false)
const lteText = ref('')
const nrText = ref('')

const MOST = { lte: 255, nr: 1024 }
const none = computed(() => !props.lte.length && !props.nr.length)
const written = (bands: number[], nr = false) => bands.map((b) => (nr ? `n${b}` : b)).join(', ')

/** "3, 7, n78" → the bands, and what is not one. */
function read(text: string, most: number): { bands: number[]; wrong: string[] } {
  const parts = text.split(/[\s,،;]+/).filter(Boolean)
  const wrong = parts.filter((p) => !/^[bn]?\d+$/i.test(p) || Number(p.replace(/\D/g, '')) < 1 || Number(p.replace(/\D/g, '')) > most)
  const bands = [...new Set(parts.filter((p) => !wrong.includes(p)).map((p) => Number(p.replace(/\D/g, ''))))].sort((a, b) => a - b)
  return { bands, wrong }
}
const lteRead = computed(() => read(lteText.value, MOST.lte))
const nrRead = computed(() => read(nrText.value, MOST.nr))
const problem = (wrong: string[]) => (wrong.length ? t('ourBands.wrong', { list: wrong.join(', ') }) : null)

function edit() {
  save.reset()
  lteText.value = props.lte.join(', ')
  nrText.value = props.nr.join(', ')
  editing.value = true
}
async function submit() {
  if (lteRead.value.wrong.length || nrRead.value.wrong.length) return
  if (await save.mutateAsync({ lte: lteRead.value.bands, nr: nrRead.value.bands }).catch(() => null)) editing.value = false
}
</script>

<template>
  <Card :title="t('ourBands.title')">
    <template v-if="can(Permission.CatalogueManage)" #actions>
      <Button size="sm" :variant="none ? 'primary' : 'secondary'" @click="edit">{{ t(none ? 'ourBands.enter' : 'vendorNames.change') }}</Button>
    </template>
    <p v-if="none" class="text-xs text-[var(--c-text-secondary)]">{{ t('ourBands.none') }}</p>
    <dl v-else class="flex flex-wrap gap-x-8 gap-y-1 text-sm">
      <div class="flex gap-2"><dt class="text-[var(--c-text-secondary)]">{{ t('ourBands.lte') }}</dt><dd class="tabular font-medium"><bdi dir="ltr">{{ written(lte) || '—' }}</bdi></dd></div>
      <div class="flex gap-2"><dt class="text-[var(--c-text-secondary)]">{{ t('ourBands.nr') }}</dt><dd class="tabular font-medium"><bdi dir="ltr">{{ written(nr, true) || '—' }}</bdi></dd></div>
    </dl>
  </Card>
  <Modal :open="editing" :title="t('ourBands.title')" :description="t('ourBands.text')" size="sm" :busy="save.isPending.value" @close="editing = false" @submit="submit">
    <div class="flex flex-col gap-4">
      <TextField v-model="lteText" latin autofocus :label="t('ourBands.lte')" :hint="t('ourBands.lteHint')" :error="problem(lteRead.wrong)" />
      <TextField v-model="nrText" latin :label="t('ourBands.nr')" :hint="t('ourBands.nrHint')" :error="problem(nrRead.wrong)" />
      <Notice v-if="save.isError.value" tone="danger">{{ (save.error.value as Error | null)?.message }}</Notice>
    </div>
    <template #actions>
      <Button variant="ghost" :disabled="save.isPending.value" @click="editing = false">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :pending="save.isPending.value">{{ t('actions.save') }}</Button>
    </template>
  </Modal>
</template>
