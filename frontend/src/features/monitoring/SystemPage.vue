<script setup lang="ts">
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Field from '@/design-system/Field.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import Search from '@/design-system/Search.vue'
import { computed, ref } from 'vue'
import { withoutDisplayMarks } from '@/i18n'
import { useI18n } from 'vue-i18n'
import Card from '@/design-system/Card.vue'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import { saveFile } from '@/api/client'
import { formatBytes, formatDateTimeBoth, formatFull } from '@/lib/format'
import SnapshotPanel from './SnapshotPanel.vue'
import type { Snapshot } from './monitor'

declare const __UI_STACK__: Record<string, string>
const ui = __UI_STACK__
const { t } = useI18n()
const search = ref('')
useFilterAddress({ search: param(search) })
const { draft } = useFilterText(search)
const chips = computed(() => [
  search.value && { text: search.value, remove: () => { search.value = '' } },
])
const pending = computed(() => draft.value.trim() !== search.value)
type Row = [string, string | undefined | null]
interface Group { title: string; rows: Row[] }

function groups(s: Snapshot): Group[] {
  const r = s.runtime
  const last = s.history.at(-1)
  const buildTools = ['Node.js', 'typescript', 'vite']
  const result: Group[] = [
    { title: t('inventory.environment'), rows: [
      [t('inventory.os'), r.os], [t('inventory.osArch'), r.osArchitecture],
      [t('inventory.processArch'), r.architecture], [t('inventory.processors'), formatFull(r.processors)],
      [t('inventory.started'), formatDateTimeBoth(r.startedAt)],
      [t('inventory.worker'), t(r.workerInProcess ? 'inventory.embedded' : 'inventory.separate')],
      [t('inventory.gc'), t(r.serverGc ? 'inventory.server' : 'inventory.workstation')],
      [t('inventory.budget'), formatBytes(r.gcBudget)],
    ] },
    { title: t('inventory.backend'), rows: [
      ['.NET', r.runtime], ['ASP.NET Core', r.aspNet], ['.NET SDK', r.sdk], ['Target', r.target],
      ['C#', r.cSharp], [t('inventory.targetLanguage'), r.targetCSharp], [t('inventory.build'), r.build],
      ['Java / JVM', t('inventory.java')],
    ] },
    ...s.databases.map(db => ({
      title: db.engine, rows: [
        [t('inventory.purpose'), t(db.engine === 'ClickHouse' ? 'inventory.analytics' : 'inventory.transactions')],
        [t('inventory.status'), t(`monitor.${db.status}`)], [t('inventory.catalogue'), db.info?.name],
        [t('inventory.version'), db.info?.version],
        [t('inventory.tables'), db.info && formatFull(db.info.tableCount)],
        [t(db.engine === 'ClickHouse' ? 'monitor.parts' : 'monitor.size'), db.info && formatBytes(db.info.sizeBytes)],
      ] as Row[],
    })),
    { title: t('inventory.frontend'), rows: Object.entries(ui).filter(([key]) => !buildTools.includes(key)) },
    { title: t('inventory.tools'), rows: Object.entries(ui).filter(([key]) => buildTools.includes(key)) },
    { title: t('monitor.capacity'), rows: [
      [t('monitor.ram'), last?.memory && formatBytes(last.memory.totalBytes)],
      [t('inventory.scope'), t(`monitor.${(last?.memoryScope ?? 'unknown')}`)],
      ...s.volumes.map(v => [[t(`monitor.${v.role}`), v.drive, v.format].filter(Boolean).join(' · '),
        v.space && formatBytes(v.space.totalBytes)] as Row),
    ] },
  ]
  return result
}

function visible(s: Snapshot) {
  const match = search.value.trim().toLowerCase()
  return groups(s).map(g => ({ ...g, rows: g.rows.filter(row =>
    [g.title, ...row].join(' ').toLowerCase().includes(match)) })).filter(g => g.rows.length)
}

function download(s: Snapshot, format: 'md' | 'json') {
  const { at, runtime, volumes, databases, history } = s
  const escape = (value: string) => value.replace(/[&<>|\r\n]/g, c => '&#' + c.charCodeAt(0) + ';')
  const rows = visible(s)
  const content = format === 'json'
    ? JSON.stringify(search.value ? { at, groups: rows } : { at, runtime, volumes, databases, sample: history.at(-1), ui }, null, 2)
    : ['# ' + t('monitor.system'), at, ...rows.map(g => [
      '## ' + escape(g.title), '| ' + t('inventory.field') + ' | ' + t('inventory.value') + ' |', '| --- | --- |',
      ...g.rows.map(([k, v]) => '| ' + escape(k) + ' | ' + escape(v || t('monitor.unknown')) + ' |'),
    ].join('\n'))].join('\n\n')
  saveFile({ blob: new Blob([withoutDisplayMarks(content)], { type: format === 'json' ? 'application/json' : 'text/markdown;charset=utf-8' }),
    filename: null }, 'system-' + at.slice(0, 10) + '.' + format)
}
</script>

<template>
  <SnapshotPanel v-slot="{ snapshot }" manual>
    <FilterBar :chips="chips">
      <Field v-slot="{ control }" :label="t('inventory.search')">
        <Search v-bind="control" v-model="draft" :placeholder="t('dashboard.widget.options.any')" />
      </Field>
    </FilterBar>
    <div class="flex flex-wrap items-center justify-end gap-3">
      <Button :disabled="pending" @click="download(snapshot, 'json')">{{ t('inventory.json') }}</Button>
      <Button :disabled="pending" variant="primary" @click="download(snapshot, 'md')">{{ t('inventory.md') }}</Button>
    </div>
    <FilterResults :count="visible(snapshot).reduce((n, group) => n + group.rows.length, 0)" :revision="search" />
    <p class="text-xs text-[var(--c-text-secondary)]">
      {{ t('inventory.note') }} <DateText :value="snapshot.at" as="datetime" />
    </p>
    <div class="grid grid-cols-2 items-start gap-4">
      <Card v-for="group in visible(snapshot)" :key="group.title" :title="group.title" flush>
        <dl class="divide-y text-sm">
          <div v-for="([key,value],i) in group.rows" :key="i" class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-4 py-2.5">
            <dt class="text-[var(--c-text-secondary)]"><bdi>{{ key }}</bdi></dt>
            <dd class="text-end font-medium [overflow-wrap:anywhere]"><bdi>{{ value || t('monitor.unknown') }}</bdi></dd>
          </div>
        </dl>
      </Card>
      <p v-if="!visible(snapshot).length" class="col-span-2 py-10 text-center">{{ t('inventory.empty') }}</p>
    </div>
  </SnapshotPanel>
</template>
