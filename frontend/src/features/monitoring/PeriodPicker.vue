<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DateField from '@/design-system/DateField.vue'
import Button from '@/design-system/Button.vue'
import { formatFull } from '@/lib/format'
import { today } from '@/lib/jalali'
import { field } from './logFilters'
import { calendarRange, type Period } from './archive'

defineProps<{ all?: boolean }>()
const period = defineModel<Period>({ required: true })
const { t } = useI18n()
const custom = ref(period.value.minutes === 0)
const start = ref(today())
const end = ref(today())
const startTime = ref('00:00')
const endTime = ref('23:59')
const range = computed(() => calendarRange(start.value, startTime.value, end.value, endTime.value))
const presets = [5, 15, 30, 60, 360, 1440, 10080, 43200, 129600]
function label(minutes: number) {
  if (minutes < 60) return t('analysis.minutes', { n: formatFull(minutes) })
  if (minutes < 1440) return t('archive.hours', { n: formatFull(minutes / 60) })
  return t('archive.days', { n: formatFull(minutes / 1440) })
}
function choose(minutes: number) {
  custom.value = false
  period.value = { minutes, currentOnly: period.value.currentOnly }
}
function apply() {
  if (range.value) period.value = { ...range.value, minutes: 0, currentOnly: period.value.currentOnly }
}
watch(period, v => { if (v.minutes) custom.value = false })
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span class="me-1 font-medium text-[var(--c-text-secondary)]">{{ t('analysis.window') }}</span>
      <button v-for="n in presets" :key="n" type="button" class="rounded-[var(--radius-md)] px-2.5 py-2 font-medium hover:bg-[var(--c-surface-hover)] aria-pressed:bg-[var(--c-accent-subtle)] aria-pressed:text-[var(--c-accent)]"
        :aria-pressed="period.minutes === n" @click="choose(n)">{{ label(n) }}</button>
      <Button v-if="all" size="sm" :variant="period.minutes === -1 ? 'secondary' : 'ghost'" @click="choose(-1)">{{ t('archive.all') }}</Button>
      <Button size="sm" :variant="custom ? 'secondary' : 'ghost'" :aria-expanded="custom"
        @click="custom = !custom">{{ t('archive.custom') }}</Button>
      <label class="ms-auto flex items-center gap-2"><input type="checkbox" :checked="period.currentOnly"
        @change="period = { ...period, currentOnly: !period.currentOnly }" />{{ t('archive.current') }}</label>
    </div>
    <form v-if="custom" class="flex flex-wrap items-end gap-3 border-t pt-3 text-xs" @submit.prevent="apply">
      <div class="w-44">
        <label for="archive-from">{{ t('logs.from') }}</label>
        <DateField id="archive-from" v-model="start" required :class="field" />
      </div>
      <label>{{ t('archive.start') }}<input v-model="startTime" required type="time" dir="ltr" :class="field" /></label>
      <div class="w-44">
        <label for="archive-to">{{ t('archive.endDate') }}</label>
        <DateField id="archive-to" v-model="end" required :class="field" />
      </div>
      <label>{{ t('archive.end') }}<input v-model="endTime" required type="time" dir="ltr" :class="field" /></label>
      <Button variant="primary" type="submit" :disabled="!range">{{ t('archive.apply') }}</Button>
      <span v-if="!range" role="alert" class="text-[var(--c-danger-text)]">{{ t('logs.invalid') }}</span>
    </form>
  </div>
</template>
