<script setup lang="ts">
/**
 * Who a dashboard is shared with (ADR-016 §9). Shown only to whoever may share it - its owner with
 * dashboard.share, or dashboard.manage - and every change is checked again by the server.
 *
 * What sharing is, said where it happens: a grant shares the arrangement, never data. Each person
 * sees each widget only with their own permissions; an editor grant edits only with dashboard.edit,
 * and nobody but the owner can widen access. A copied link is a link: it grants nothing.
 */
import { ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { DASHBOARDS_KEY, type DashboardDetail } from '@/api/dashboards'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import GrantList from '@/features/sharing/GrantList.vue'

const props = defineProps<{ open: boolean; dashboard: DashboardDetail }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const copied = ref(false)
watch(() => props.open, (open) => { if (open) copied.value = false })
async function copyLink() {
  const url = `${window.location.origin}/dashboards/${props.dashboard.id}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <Modal :open="open" size="lg" :title="t('dashboard.sharing.title', { name: dashboard.name })" :busy="false" @close="emit('close')">
    <div class="flex flex-col gap-4 text-sm">
      <I18nT keypath="dashboard.sharing.what" tag="p" class="text-xs text-[var(--c-text-secondary)]" scope="global">
        <template #canEdit><strong>{{ t('dashboard.sharing.canEdit') }}</strong></template>
      </I18nT>

      <GrantList :path="`/api/v1/dashboards/${dashboard.id}`" :touched="[[...DASHBOARDS_KEY]]" :open="open" editable />

      <div class="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-surface-sunken)] px-3 py-2">
        <span class="min-w-0 flex-1 text-xs text-[var(--c-text-secondary)]">
          {{ t('dashboard.sharing.linkNote') }}
        </span>
        <Button size="sm" @click="copyLink">{{ copied ? t('dashboard.sharing.linkCopied') : t('dashboard.sharing.copyLink') }}</Button>
      </div>
    </div>
    <template #actions>
      <Button variant="primary" @click="emit('close')">{{ t('actions.done') }}</Button>
    </template>
  </Modal>
</template>
