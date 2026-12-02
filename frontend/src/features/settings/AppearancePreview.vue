<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BarChart from '@/design-system/BarChart.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import TextField from '@/design-system/TextField.vue'
import Toggle from '@/design-system/Toggle.vue'

/**
 * The application in miniature: the real components, not pictures of them.
 *
 * Every setting applies to the whole page the moment it is chosen, so this is not a mock-up that
 * could disagree with the result. It exists because the settings page itself has no table, no form
 * and no chart, and those are what density and the type scale are for.
 *
 * The figures are invented, and say so by being round.
 */
const { t } = useI18n()
const sample = ref('Galaxy A55')
const on = ref(true)

const rows = [
  { vendor: 'Samsung', bindings: '49,000,000', share: '44%' },
  { vendor: 'Xiaomi', bindings: '27,000,000', share: '24%' },
  { vendor: 'Apple', bindings: '12,000,000', share: '11%' },
]

const bars = [
  { key: 'Samsung', count: 49_000_000, percent: 44 },
  { key: 'Xiaomi', count: 27_000_000, percent: 24 },
  { key: 'Apple', count: 12_000_000, percent: 11 },
]
</script>

<template>
  <Card :title="t('appearance.preview.title')" :subtitle="t('appearance.preview.subtitle')">
    <div class="flex flex-col gap-4">
      <div>
        <p class="text-lg font-semibold tracking-tight">{{ t('appearance.preview.heading') }}</p>
        <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
          {{ t('appearance.preview.description') }}
        </p>
      </div>

      <div class="overflow-x-auto rounded-[var(--radius-md)] border">
        <table class="w-full text-sm">
          <thead class="bg-[var(--c-surface-sunken)] text-start text-xs text-[var(--c-text-muted)]">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">{{ t('appearance.preview.vendor') }}</th>
              <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('appearance.preview.bindings') }}</th>
              <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('appearance.preview.share') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="row in rows" :key="row.vendor">
              <td class="px-3 py-2">{{ row.vendor }}</td>
              <td class="px-3 py-2 text-end">{{ row.bindings }}</td>
              <td class="px-3 py-2 text-end">{{ row.share }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <BarChart :data="bars" height="auto" :unit="t('appearance.preview.unit')" />

      <form class="flex flex-col gap-3" @submit.prevent>
        <TextField v-model="sample" :label="t('appearance.preview.model')" :hint="t('appearance.preview.modelHint')" />
        <Toggle v-model="on" :label="t('appearance.preview.switch')" :description="t('appearance.preview.switchHint')" />
        <div class="flex flex-wrap gap-2">
          <Button variant="primary">{{ t('appearance.preview.primary') }}</Button>
          <Button>{{ t('appearance.preview.secondary') }}</Button>
        </div>
      </form>
    </div>
  </Card>
</template>
