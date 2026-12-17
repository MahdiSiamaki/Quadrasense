<script setup lang="ts">
import MonitoringHeader from './MonitoringHeader.vue'
import Select from '@/design-system/Select.vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'

defineProps<{ logs?: boolean; at?: string; busy: boolean; manualOnly?: boolean }>()
defineEmits<{ refresh: [] }>()
const interval = defineModel<string>({ required: true })
const { t } = useI18n()
</script>

<template>
  <MonitoringHeader :logs="logs">
    <span v-if="at" class="tabular text-xs whitespace-nowrap text-[var(--c-text-secondary)]">
      {{ t('monitor.updated') }} <DateText :value="at" as="time" />
    </span>
    <Select v-if="!manualOnly" v-model="interval" :aria-label="t('monitor.interval')" class="w-44">
      <option value="0">{{ t('monitor.manual') }}</option>
      <option v-for="n in [15,30,60]" :key="n" :value="String(n)">{{ t('monitor.every', { n: formatFull(n) }) }}</option>
    </Select>
    <Button :pending="busy" @click="$emit('refresh')">{{ t('monitor.refresh') }}</Button>
  </MonitoringHeader>
</template>
