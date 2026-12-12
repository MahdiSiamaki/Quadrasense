<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import DateField from '@/design-system/DateField.vue'
import { addDays, today } from '@/lib/jalali'
import { formatFull } from '@/lib/format'
import { field } from './logFilters'
const start = defineModel<string>('start', { required: true })
const end = defineModel<string>('end', { required: true })
const { t } = useI18n()
function recent(days: number) {
  // The parent propagates a controlled model on its next render.
  const day = today()
  end.value = day
  start.value = addDays(day, 1 - days)
}
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <div>
      <label for="log-from">{{ t('logs.from') }}</label>
      <DateField id="log-from" v-model="start" :class="field" />
    </div>
    <div>
      <label for="log-to">{{ t('logs.to') }}</label>
      <DateField id="log-to" v-model="end" :class="field" />
    </div>
    <div class="col-span-2 flex flex-wrap gap-4">
      <button v-for="n in [1,7,30]" :key="n" type="button" class="font-medium text-[var(--c-accent)] hover:underline" @click="recent(n)">
        {{ n === 1 ? t('logs.today') : t('logs.recent', { n: formatFull(n) }) }}
      </button>
      <span v-if="start && end && start > end" role="alert" class="text-[var(--c-danger-text)]">{{ t('logs.invalid') }}</span>
    </div>
  </div>
</template>
