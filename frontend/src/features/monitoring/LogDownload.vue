<script setup lang="ts">
import Select from '@/design-system/Select.vue'
import Notice from '@/design-system/Notice.vue'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { api, ApiError, saveFile } from '@/api/client'
import { formatFull } from '@/lib/format'
import type { AuditFilters } from '@/api/admin'

const props = defineProps<{ count: number; disabled: boolean; filters?: AuditFilters; query?: object; history?: boolean }>()
const { t } = useI18n()
const { can } = useAuth()
const format = ref('csv')
const pending = ref(false)
const error = ref('')
watch(() => [props.filters, props.query], () => { error.value = '' })
async function download() {
  pending.value = true
  error.value = ''
  try {
    const source = props.filters ? 'audit' : props.history ? 'monitoring/history' : 'monitoring'
    const result = await api.download('/api/v1/' + source + '/download', {
      format: format.value, filters: props.filters, query: props.query,
    })
    saveFile(result, source.replace('/', '-') + '.' + format.value)
  } catch (e) {
    error.value = e instanceof ApiError && e.status === 413 ? 'limit'
      : e instanceof ApiError && e.status === 409 ? 'expired' : 'failed'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div v-if="can(Permission.DataExport)" class="flex flex-wrap items-center gap-2">
    <Select v-model="format" :disabled="pending" :aria-label="t('logs.format')" size="sm">
      <option v-for="code in ['csv','json']" :key="code" :value="code">{{ code.toUpperCase() }}</option>
    </Select>
    <Button size="sm" :pending="pending" :disabled="disabled || !count || count > 10000" @click="download">
      {{ history ? t('archive.metricExport') : t('logs.download', { n: formatFull(count) }) }}
    </Button>
    <Notice v-if="error" tone="danger">{{ t(`logs.${error}`) }}</Notice>
    <p v-else-if="count > 10000" class="text-xs text-[var(--c-text-secondary)]">{{ t('logs.limit') }}</p>
  </div>
</template>
