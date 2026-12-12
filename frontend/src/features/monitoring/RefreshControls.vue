<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'

defineProps<{ at?: string; busy: boolean; manualOnly?: boolean }>()
defineEmits<{ refresh: [] }>()
const interval = defineModel<string>({ required: true })
const { t } = useI18n()
</script>

<template>
  <div class="flex flex-wrap items-center gap-3 text-xs">
    <span v-if="at" class="text-[var(--c-text-secondary)]">
      {{ t('monitor.updated') }} <DateText :value="at" as="time" />
    </span>
    <select v-if="!manualOnly" v-model="interval" :aria-label="t('monitor.interval')" class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5">
      <option value="0">{{ t('monitor.manual') }}</option>
      <option v-for="n in [15,30,60]" :key="n" :value="String(n)">{{ t('monitor.every', { n: formatFull(n) }) }}</option>
    </select>
    <Button size="sm" :pending="busy" @click="$emit('refresh')">{{ t('monitor.refresh') }}</Button>
  </div>
</template>
