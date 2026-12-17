<script setup lang="ts">
import Icon from '@/design-system/Icon.vue'
import { usePopover } from '@/design-system/usePopover'
import Notice from '@/design-system/Notice.vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { api, ApiError, saveFile } from '@/api/client'
import { formatFull } from '@/lib/format'
import type { AuditFilters } from '@/api/admin'

const props = defineProps<{ count: number; disabled: boolean; filters?: AuditFilters; query?: object; history?: boolean }>()
const { t } = useI18n()
const { can } = useAuth()
const trigger = ref<InstanceType<typeof Button>>()
const anchor = computed<HTMLElement | null>(() => trigger.value?.$el ?? null)
const panel = ref<HTMLElement | null>(null)
const { open, home, place, close } = usePopover(anchor, panel, { align: 'end' })
const over = computed(() => props.count > 10_000)
const pending = ref(false)
const error = ref('')
watch(() => [props.filters, props.query], () => { error.value = '' })
async function download(format: string) {
  if (props.disabled || pending.value || !props.count || over.value) return
  pending.value = true
  error.value = ''
  try {
    const source = props.filters ? 'audit' : props.history ? 'monitoring/history' : 'monitoring'
    const result = await api.download('/api/v1/' + source + '/download', {
      format, filters: props.filters, query: props.query,
    })
    saveFile(result, source.replace('/', '-') + '.' + format)
    close()
  } catch (e) {
    error.value = e instanceof ApiError && e.status === 413 ? 'limit'
      : e instanceof ApiError && e.status === 409 ? 'expired' : 'failed'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div v-if="can(Permission.DataExport)">
    <Button ref="trigger" class="h-(--control-h)" aria-haspopup="dialog" :aria-expanded="open" :disabled="disabled || !count" @click="open = !open">
      <Icon name="download" :size="15" />{{ t('filterBar.export') }}
    </Button>
    <Teleport :to="home">
      <div v-if="open" ref="panel" role="dialog" tabindex="-1" :aria-label="t('filterBar.export')" :style="place"
        class="fixed z-50 w-72 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 text-sm shadow-[var(--shadow-md)] motion-safe:transition-[opacity,scale] motion-safe:duration-(--duration-popover) motion-safe:starting:scale-[0.97] motion-safe:starting:opacity-0">
        <p class="font-medium">{{ t(over ? (history ? 'filterBar.matching' : 'filterBar.eventsMatch') : 'logs.download', { n: formatFull(count) }) }}</p>
        <p v-if="over" class="mt-1 text-pretty text-[var(--c-text-secondary)]">{{ t('filterBar.limit') }}</p>
        <Notice v-if="error" tone="danger">{{ t(`logs.${error}`) }}</Notice>
        <div class="mt-3 flex gap-2">
          <Button v-for="format in ['csv', 'json']" :key="format" size="sm" :variant="format === 'csv' ? 'primary' : 'secondary'"
            :disabled="disabled || pending || over || !count" @click="download(format)">
            {{ format.toUpperCase() }}
          </Button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
