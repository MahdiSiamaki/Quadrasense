<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import PeriodPicker from '@/features/monitoring/PeriodPicker.vue'
import { field } from '@/features/monitoring/logFilters'
import { EVENTS, SOURCES } from '../data'
import { l, n } from '../useStage'

/** Operational logs as it is today: the page's own classes and, for the time range, its own component. */
const { t } = useI18n()
const period = ref({ minutes: 1440, currentOnly: false })
const anys = ['kind', 'level', 'method', 'status'] as const
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <h2 class="text-lg font-semibold">{{ t('monitor.events') }}</h2>
    <div class="flex flex-wrap items-center gap-3 text-xs">
      <span class="text-[var(--c-text-secondary)]">{{ t('monitor.updated') }} <DateText value="2026-12-13T15:04:54Z" as="time" /></span>
      <select class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5" :aria-label="t('monitor.interval')">
        <option>{{ t('monitor.manual') }}</option>
      </select>
      <Button size="sm">{{ t('monitor.refresh') }}</Button>
    </div>
  </div>
  <p class="text-xs text-[var(--c-text-secondary)]">{{ t('archive.scope') }}</p>
  <Card data-first>
    <PeriodPicker v-model="period" all />
    <div class="mt-4 grid grid-cols-4 gap-3 border-t pt-4 text-xs text-[var(--c-text-secondary)]">
      <label class="col-span-2">{{ t('screens.audit.search') }} <input type="search" :placeholder="t('logs.query')" :class="field" /></label>
      <label v-for="k in anys" :key="k">{{ t(`logs.${k}`) }}
        <select :class="field"><option>{{ t('logs.any') }}</option></select>
      </label>
      <div class="col-span-2 flex flex-wrap items-end gap-3">
        <label class="flex items-center gap-2"><input type="checkbox" />{{ t('logs.slow') }}</label>
        <select class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5" :aria-label="t('logs.sort')"><option>{{ t('logs.newest') }}</option></select>
        <select class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5" :aria-label="t('archive.size')"><option>{{ n(25) }}</option></select>
      </div>
      <div class="col-span-full flex flex-wrap items-center gap-3">
        <span class="text-[var(--c-success-text)]">{{ t('archive.saved') }} <DateText value="2026-12-13T15:04:50Z" as="time" /></span>
        <Button size="sm" variant="ghost" class="ms-auto">{{ t('logs.clear') }}</Button>
        <select class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5" :aria-label="t('logs.format')"><option>CSV</option></select>
        <Button size="sm" disabled>{{ t('logs.download', { n: n(18426) }) }}</Button>
        <span class="text-[var(--c-danger-text)]">{{ t('logs.limit') }}</span>
      </div>
      <div class="col-span-full flex flex-wrap items-center gap-2">
        <span>{{ t('archive.sources') }}</span>
        <button v-for="s in SOURCES" :key="s.raw" type="button" class="inline-flex max-w-full items-center gap-2 rounded-[var(--radius-md)] border px-2 py-1 hover:bg-[var(--c-surface-hover)]">
          <bdi dir="ltr" class="min-w-0 font-mono [overflow-wrap:anywhere]">{{ s.raw }}</bdi>
          <strong>{{ n(s.count) }}</strong>
          <span v-if="s.errors" class="text-[var(--c-danger-text)]">{{ t('logs.error') }} {{ n(s.errors) }}</span>
        </button>
      </div>
    </div>
  </Card>
  <Card flush>
    <dl class="grid grid-cols-4 divide-x border-b py-3">
      <div
        v-for="[label, value] in [[t('logs.total'), n(18426)], [t('logs.errors'), n(214)], [t('logs.slowCount'), n(61)], [t('analysis.p95'), `${n(412)} ${l('ms', 'میلی‌ثانیه')}`]]"
        :key="label"
        class="flex items-center justify-between gap-2 px-4"
      >
        <dt class="text-xs text-[var(--c-text-secondary)]">{{ label }}</dt>
        <dd class="tabular font-semibold">{{ value }}</dd>
      </div>
    </dl>
    <table class="w-full text-start text-sm">
      <thead class="border-b text-xs text-[var(--c-text-secondary)]">
        <tr><th v-for="k in ['time', 'level', 'source', 'status', 'elapsed']" :key="k" scope="col" class="px-4 py-2 text-start font-medium">{{ t(`logs.${k}`) }}</th></tr>
      </thead>
      <tbody class="divide-y">
        <tr v-for="e in EVENTS" :key="e.id" class="cursor-pointer hover:bg-[var(--c-surface-hover)]">
          <td class="tabular px-4 py-2 whitespace-nowrap"><button type="button" class="hover:underline"><DateText :value="e.at" as="datetime" /></button></td>
          <td class="px-4 py-2 text-xs" :class="e.level === 'info' ? 'text-[var(--c-text-secondary)]' : e.level === 'warning' ? 'text-[var(--c-warning-text)]' : 'text-[var(--c-danger-text)]'">{{ t(`logs.${e.level}`) }}</td>
          <td class="px-4 py-2 font-mono text-xs [overflow-wrap:anywhere]"><bdi dir="ltr">{{ e.method }} {{ e.raw }}</bdi></td>
          <td class="px-4 py-2"><bdi dir="ltr">{{ e.status }}</bdi></td>
          <td class="tabular px-4 py-2">{{ n(e.ms) }} {{ l('ms', 'میلی‌ثانیه') }}</td>
        </tr>
      </tbody>
    </table>
  </Card>
</template>
