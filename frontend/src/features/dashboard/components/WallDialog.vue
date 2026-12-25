<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DashboardList } from '@/api/dashboards'
import Button from '@/design-system/Button.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import Field from '@/design-system/Field.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'
import { TEMPLATES, templateName } from '../templates'

/** Which dashboards a wall screen turns between, and how long each one stays. */
const props = defineProps<{ open: boolean; list: DashboardList | undefined; current: string }>()
const emit = defineEmits<{ close: []; start: [stops: string[], seconds: number] }>()
const { t } = useI18n()

const groups = computed(() => [
  { key: 'mine', items: (props.list?.mine ?? []).map((d) => ({ to: `/dashboards/${d.id}`, name: d.name })) },
  { key: 'sharedWithMe', items: (props.list?.sharedWithMe ?? []).map((d) => ({ to: `/dashboards/${d.id}`, name: d.name })) },
  { key: 'templates', items: TEMPLATES.map((one) => ({ to: `/dashboards/templates/${one.key}`, name: templateName(one) })) },
].filter((group) => group.items.length))

const chosen = ref<string[]>([])
const seconds = ref('60')
watch(() => props.open, (open) => { if (open) chosen.value = [props.current] })

const times = computed(() => [
  { value: '30', label: t('wall.seconds', { n: formatFull(30) }, 30) },
  ...[1, 2, 5].map((n) => ({ value: String(n * 60), label: t('wall.minutes', { n: formatFull(n) }, n) })),
])
/** In the order of the list, not of the ticks: it is the order the screen shows them in. */
const stops = computed(() => groups.value.flatMap((group) => group.items.map((item) => item.to)).filter((to) => chosen.value.includes(to)))
function choose(to: string, on: boolean) {
  chosen.value = on ? [...chosen.value, to] : chosen.value.filter((one) => one !== to)
}
</script>

<template>
  <Modal :open="open" :title="t('wall.title')" :description="t('wall.text')" @close="emit('close')" @submit="stops.length && emit('start', stops, Number(seconds))">
    <div class="flex flex-col gap-4">
      <div class="flex max-h-[18rem] flex-col gap-3 overflow-y-auto overscroll-contain rounded-[var(--radius-md)] border p-3">
        <fieldset v-for="group in groups" :key="group.key" class="flex flex-col gap-1.5">
          <legend class="mb-1 text-xs font-medium text-[var(--c-text-secondary)]">{{ t(`dashboard.switcher.${group.key}`) }}</legend>
          <Checkbox v-for="item in group.items" :key="item.to" :model-value="chosen.includes(item.to)" @update:model-value="choose(item.to, $event)">
            <bdi>{{ item.name }}</bdi>
          </Checkbox>
        </fieldset>
      </div>
      <Field v-if="stops.length > 1" group :label="t('wall.each')">
        <SegmentedControl v-model="seconds" :options="times" :label="t('wall.each')" />
      </Field>
    </div>
    <template #actions>
      <Button variant="ghost" @click="emit('close')">{{ t('actions.cancel') }}</Button>
      <Button type="submit" variant="primary" :disabled="!stops.length">{{ t('wall.start') }}</Button>
    </template>
  </Modal>
</template>
