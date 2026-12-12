<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import RefreshControls from './RefreshControls.vue'
import { useMonitor, type Snapshot } from './monitor'

const props = defineProps<{ title: string; manual?: boolean }>()
const { t } = useI18n()
const interval = ref(props.manual ? '0' : '15')
const { data, isFetching, isPending, isError, error, refetch } = useMonitor<Snapshot>('snapshot', interval)
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="text-lg font-semibold">{{ title }}</h2>
    <RefreshControls v-model="interval" :busy="isFetching" :at="data?.at" @refresh="refetch()" />
  </div>
  <p v-if="data && isError" role="alert" class="text-sm text-[var(--c-danger-text)]">{{ t('monitor.stale') }}</p>
  <AsyncBoundary :is-loading="isPending" :is-error="isError && !data" :error="error" @retry="refetch()">
    <slot v-if="data" :snapshot="data" :last="data.history.at(-1)" />
  </AsyncBoundary>
</template>
