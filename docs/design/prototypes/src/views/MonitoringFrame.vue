<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Frame from '../parts/Frame.vue'
import PageHeader from '../parts/PageHeader.vue'
import Select from '../parts/Select.vue'
import { l } from '../useStage'

/** Monitoring's own frame, with today's three layers over the work or with the one header, in either of its forms. */
defineProps<{ look: 'today' | 'one' | 'line' | 'bar' }>()
const { t } = useI18n()
const tabs = computed(() => [
  { id: 'health', label: t('monitor.health') },
  { id: 'analysis', label: t('monitor.analysis') },
  { id: 'events', label: t('monitor.events') },
  { id: 'audit', label: l('Audit log', 'گزارش ممیزی') },
  { id: 'system', label: t('monitor.system') },
])
const tab = ref('events')
const every = ref('0')
</script>

<template>
  <Frame v-if="look === 'today' || look === 'bar'" current="monitoring" bar :crumbs="look === 'bar' ? [] : [t('nav.monitoring'), t('monitor.events')]">
    <div class="flex flex-col gap-5">
      <header class="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b">
        <h1 class="pb-3 text-xl font-semibold tracking-tight">{{ t('nav.monitoring') }}</h1>
        <nav class="flex flex-wrap gap-5" :aria-label="t('nav.monitoring')">
          <a
            v-for="s in tabs"
            :key="s.id"
            href="#"
            :aria-current="s.id === 'events' ? 'page' : undefined"
            class="border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--c-text-secondary)] hover:text-[var(--c-text)] aria-[current=page]:border-[var(--c-accent)] aria-[current=page]:text-[var(--c-accent)]"
            @click.prevent
          >{{ s.label }}</a>
        </nav>
        <span v-if="look === 'bar'" class="ms-auto flex items-center gap-3 pb-2 text-xs">
          <span class="text-[var(--c-text-secondary)]">{{ t('monitor.updated') }} <DateText value="2026-12-13T15:04:54Z" as="time" /></span>
          <Button size="sm">{{ t('monitor.refresh') }}</Button>
        </span>
      </header>
      <slot />
    </div>
  </Frame>

  <Frame v-else current="monitoring">
    <template #header>
      <PageHeader v-model:tab="tab" :title="t('nav.monitoring')" article="logs" :tabs="tabs" :compact="look === 'line'">
        <template #actions>
          <span class="tabular text-xs whitespace-nowrap text-[var(--c-text-secondary)]">{{ t('monitor.updated') }} <DateText value="2026-12-13T15:04:54Z" as="time" /></span>
          <Select v-model="every" :class="look === 'line' ? 'w-28' : 'w-44'" :label="t('monitor.interval')" :options="[{ value: '0', label: look === 'line' ? t('monitor.manual') : l('Refresh: manual', 'به‌روزرسانی: دستی') }, { value: '30', label: t('monitor.every', { n: l('30', '۳۰') }) }]" />
          <Button class="h-(--control-h)">{{ t('monitor.refresh') }}</Button>
        </template>
      </PageHeader>
    </template>
    <div class="flex flex-col gap-4"><slot /></div>
  </Frame>
</template>
