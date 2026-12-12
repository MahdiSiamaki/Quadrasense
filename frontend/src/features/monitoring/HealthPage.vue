<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import { formatBytes, formatDuration, formatFull, formatPercent } from '@/lib/format'
import CapacityRow from './CapacityRow.vue'
import RecordingState from './RecordingState.vue'
import SnapshotPanel from './SnapshotPanel.vue'
import { health } from './monitor'

const { t } = useI18n()
</script>

<template>
  <SnapshotPanel v-slot="{ snapshot: s, last }" :title="t('monitor.health')">
    <Card>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="size-2.5 rounded-full" :class="health(s) === 'normal' ? 'bg-[var(--c-success)]' : health(s) === 'critical' ? 'bg-[var(--c-danger)]' : 'bg-[var(--c-warning)]'" />
          <h3 class="font-semibold">{{ t(`monitor.${health(s)}`) }}</h3>
          <span v-if="health(s) !== 'partial' && (!last?.memory || s.volumes.some(v => !v.space) || s.databases.some(db => !db.info))"
            class="text-xs text-[var(--c-text-secondary)]">{{ t('monitor.partial') }}</span>
        </div>
        <span class="text-xs text-[var(--c-text-secondary)]">{{ t('monitor.scope') }}</span>
      </div>
      <dl class="mt-5 grid grid-cols-4 divide-x">
        <div v-for="[key, value] in [
          ['cpu', last?.cpuPercent == null ? '—' : formatPercent(last.cpuPercent)],
          ['working', last ? formatBytes(last.workingSet) : '—'],
          ['threads', last ? formatFull(last.threads) : '—'],
          ['uptime', formatDuration(Date.parse(s.at) - Date.parse(s.runtime.startedAt))],
        ]" :key="key" class="px-5 first:ps-0">
          <dt class="text-xs text-[var(--c-text-secondary)]">{{ t(`monitor.${key}`) }}</dt>
          <dd class="tabular mt-2 text-xl font-semibold tracking-tight"><bdi>{{ value }}</bdi></dd>
        </div>
      </dl>
    </Card>
    <div class="grid grid-cols-[1.25fr_1fr] items-start gap-4">
      <Card :title="t('monitor.capacity')" :subtitle="t('monitor.thresholds')">
        <div class="-my-3 divide-y">
          <CapacityRow :space="last?.memory" :label="t('monitor.ram')" :note="t(`monitor.${(last?.memoryScope ?? 'unknown')}`)" />
          <CapacityRow v-for="(v,i) in s.volumes" :key="i" :space="v.space"
            :label="[t(`monitor.${v.role}`), v.drive, v.format].filter(Boolean).join(' · ')" />
        </div>
      </Card>
      <Card :title="t('monitor.stores')" :subtitle="t('monitor.latency')">
        <div class="-my-3 divide-y">
          <div v-for="db in s.databases" :key="db.engine" class="space-y-3 py-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-sm"><bdi dir="ltr">{{ db.engine }}</bdi></strong>
              <span class="rounded-full px-2 py-1 text-xs font-medium"
                :class="db.info ? 'bg-[var(--c-success-subtle)] text-[var(--c-success-text)]' : 'bg-[var(--c-danger-subtle)] text-[var(--c-danger-text)]'">
                {{ t(`monitor.${db.status}`) }} · {{ formatDuration(db.elapsedMs) }}
              </span>
            </div>
            <template v-if="db.info">
              <p class="text-xs text-[var(--c-text-secondary)]"><bdi dir="ltr">{{ db.info.name }} · {{ db.info.version }}</bdi></p>
              <div class="flex flex-wrap justify-between gap-2 text-sm">
                <span>{{ t('monitor.tables', { n: formatFull(db.info.tableCount) }) }}</span>
                <span>{{ t(db.engine === 'ClickHouse' ? 'monitor.parts' : 'monitor.size') }} <bdi>{{ formatBytes(db.info.sizeBytes) }}</bdi></span>
              </div>
            </template>
          </div>
        </div>
      </Card>
    </div>
    <Card v-if="s.recording" :title="t('archive.storage')" :subtitle="t('archive.storageHint')">
      <template #actions><RecordingState :recording="s.recording" /></template>
      <table v-if="s.archive?.length" class="w-full text-start text-sm">
        <thead class="text-xs text-[var(--c-text-secondary)]">
          <tr>
            <th scope="col" class="pb-2 text-start font-medium">{{ t('logs.source') }}</th>
            <th scope="col" class="pb-2 text-start font-medium">{{ t('archive.bytes') }}</th>
            <th scope="col" class="pb-2 text-start font-medium">{{ t('archive.first') }}</th>
            <th scope="col" class="pb-2 text-start font-medium">{{ t('archive.last') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in s.archive" :key="row.kind" class="border-t">
            <th scope="row" class="py-2 text-start font-medium">
              <RouterLink class="text-[var(--c-accent)] hover:underline" :to="row.kind === 'events' ? '/monitoring/events' : '/monitoring/analysis'">
                {{ row.kind === 'events' ? t('monitor.events') : t('archive.samples') }}
              </RouterLink>
            </th>
            <td class="tabular"><bdi>{{ formatBytes(row.bytes) }}</bdi></td>
            <td><DateText :value="row.firstAt" as="datetime" /></td>
            <td><DateText :value="row.lastAt" as="datetime" /></td>
          </tr>
        </tbody>
      </table>
      <p v-else role="status" class="text-sm text-[var(--c-warning-text)]">{{ t('archive.unavailable') }}</p>
    </Card>
  </SnapshotPanel>
</template>
