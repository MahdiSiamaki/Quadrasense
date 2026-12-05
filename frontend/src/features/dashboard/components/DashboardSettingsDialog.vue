<script setup lang="ts">
/**
 * Settings that belong to the dashboard rather than to one widget: its description, how often its
 * aggregate widgets refresh, and its default view.
 *
 * The default view is saved only on purpose (ADR-016 §8): "Use the current view" takes what the URL
 * shows now - count unit, unknown devices, range, filters - and makes it what the dashboard opens
 * with. Looking at a filtered view never changes the saved dashboard by itself.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'
import type { DashboardLens, RefreshMinutes } from '../types/definition'
import { viewWords } from '../composables/lens'

const props = defineProps<{
  open: boolean
  description: string
  refreshMinutes: RefreshMinutes
  defaults: DashboardLens
  /** What is on screen now: the saved defaults with the URL on top. */
  current: DashboardLens
}>()

const emit = defineEmits<{
  close: []
  apply: [value: { description: string; refreshMinutes: RefreshMinutes; defaults: DashboardLens }]
}>()

const { t } = useI18n()
const text = ref('')
const refresh = ref<RefreshMinutes>(0)
const defaults = ref<DashboardLens>({})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    text.value = props.description
    refresh.value = props.refreshMinutes
    defaults.value = { ...props.defaults }
  },
  { immediate: true },
)

// SegmentedControl takes strings; the interval is a number in the definition.
const refreshOptions = computed(() =>
  [0, 5, 15, 30].map((minutes) => ({
    value: String(minutes),
    label: minutes ? t('dashboard.settings.minutes', { n: formatFull(minutes) }) : t('common.off'),
  })),
)

const refreshChoice = computed({
  get: () => String(refresh.value),
  set: (value: string) => (refresh.value = Number(value) as RefreshMinutes),
})

const differs = computed(() => JSON.stringify(normalised(props.current)) !== JSON.stringify(normalised(defaults.value)))

function normalised(lens: DashboardLens) {
  return {
    countBy: lens.countBy ?? 'bindings',
    includeUnknownDevice: lens.includeUnknownDevice ?? false,
    range: lens.range ?? 'all',
    vendor: lens.vendor ?? null,
    deviceType: lens.deviceType ?? null,
    operatingSystem: lens.operatingSystem ?? null,
    tac: lens.tac ?? null,
  }
}

function useCurrent() {
  const next: DashboardLens = {}
  for (const [key, value] of Object.entries(props.current)) if (value !== undefined) (next as Record<string, unknown>)[key] = value
  defaults.value = next
}

function apply() {
  emit('apply', { description: text.value.trim(), refreshMinutes: refresh.value, defaults: defaults.value })
}
</script>

<template>
  <Modal :open="open" :title="t('dashboard.settings.title')" @close="emit('close')" @submit="apply">
    <div class="flex flex-col gap-4 text-sm">
      <div class="flex flex-col gap-1">
        <label for="dashboard-settings-description" class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.naming.description') }}</label>
        <textarea
          id="dashboard-settings-description"
          v-model="text"
          rows="2"
          :dir="text ? 'auto' : undefined"
          maxlength="1000"
          class="w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-1.5 text-sm"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.settings.refresh') }}</span>
        <SegmentedControl v-model="refreshChoice" :options="refreshOptions" :label="t('dashboard.settings.refreshLabel')" />
        <p class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.settings.refreshNote') }}</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.settings.view') }}</span>
        <p class="text-xs">{{ viewWords(defaults).join(' · ') }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <Button size="sm" :disabled="!differs" @click="useCurrent">{{ t('dashboard.settings.useCurrent') }}</Button>
          <Button size="sm" variant="ghost" @click="defaults = {}">{{ t('dashboard.settings.reset') }}</Button>
        </div>
        <p v-if="differs" class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.settings.onScreen', { view: viewWords(current).join(' · ') }) }}</p>
      </div>
    </div>
    <template #actions>
      <Button variant="ghost" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary">{{ t('actions.apply') }}</Button>
    </template>
  </Modal>
</template>
