<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import type { CaseEntry } from '@/api/cases'
import DateText from '@/design-system/DateText.vue'
import { formatFull } from '@/lib/format'
import { statusText } from './words'

/** What happened, newest first. A person's words are theirs; every other line is written here from its facts. */
const props = defineProps<{ entries: CaseEntry[] }>()
const { t } = useI18n()
const newest = computed(() => [...props.entries].sort((a, b) => b.id - a.id).map((entry) => ({ entry, s: sentence(entry) })))

/** The sentence of an entry, and what stands in it. `day` is a date with its hover, so it is a slot and not text. */
function sentence(e: CaseEntry): { key: string; person: string; to: string; status: string; outcome: string; n: string; count: number } {
  const key = e.kind === 'changed' ? `changed.${e.facts.what}` : e.kind === 'assigned' ? (e.facts.to === undefined ? 'freed' : e.facts.to === e.by ? 'taken' : 'assigned') : e.kind
  const rows = e.facts.rows ?? 0
  return {
    key: `cases.log.${key}`, person: e.by ?? '', to: e.facts.to ?? '', status: e.facts.status ? statusText(e.facts.status, null) : '',
    outcome: e.facts.outcome ? t(`cases.outcome.${e.facts.outcome}`) : '', n: formatFull(rows), count: rows,
  }
}
</script>

<template>
  <ol class="flex flex-col">
    <li v-for="{ entry, s } in newest" :key="entry.id" class="relative flex gap-3 pb-4 last:pb-0">
      <span aria-hidden="true" class="mt-1.5 size-2 shrink-0 rounded-full" :class="entry.kind === 'changed' ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-border-strong)]'" />
      <div class="min-w-0 flex-1">
        <p class="text-sm" :class="{ 'font-medium': entry.kind === 'changed' }">
          <I18nT :keypath="s.key" :plural="s.count" scope="global">
            <template #person><bdi>{{ s.person }}</bdi></template>
            <template #to><bdi>{{ s.to }}</bdi></template>
            <template #status>{{ s.status }}</template>
            <template #outcome>{{ s.outcome }}</template>
            <template #n>{{ s.n }}</template>
            <template #day><DateText :value="entry.facts.day" /></template>
          </I18nT>
          <span class="ms-2 text-xs font-normal text-[var(--c-text-muted)]"><DateText :value="entry.at" as="relative" /></span>
        </p>
        <p v-if="entry.text" class="mt-1 max-w-prose text-sm text-pretty whitespace-pre-line text-[var(--c-text-secondary)]"><bdi>{{ entry.text }}</bdi></p>
      </div>
    </li>
  </ol>
</template>
