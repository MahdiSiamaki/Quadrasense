<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { setPaper, useAppearance } from '@/lib/appearance'
import { EXPORT_PIXEL_RATIO, provideReportMode } from '@/lib/report-mode'
import type { Language } from '@/i18n'
import Button from './Button.vue'
import Icon from './Icon.vue'
import SegmentedControl from './SegmentedControl.vue'

/**
 * A page made to be printed, or kept as a PDF: white A4 sheets, in the language its reader needs.
 *
 * The browser makes the file. Its words stay text a person can search and copy, Persian is set as the browser sets it, and
 * no PDF engine runs on the server. The route has no shell (`meta.chrome: false`), and the bar above the sheet is not
 * printed. Nothing on paper can be hovered or zoomed, so whatever is drawn here draws as a report (lib/report-mode).
 */
defineProps<{ back: { label: string; to: string }; title: string; number: string; ready?: boolean }>()
const { t } = useI18n()
const { appearance } = useAppearance()
provideReportMode({ pixelRatio: EXPORT_PIXEL_RATIO })

const language = ref<Language>(appearance.language === 'fa' ? 'fa' : 'en')
onMounted(() => setPaper(language.value))
watch(language, setPaper)
onBeforeUnmount(() => setPaper(null))
const print = () => window.print()
</script>

<template>
  <div class="min-h-dvh bg-[var(--c-canvas)]">
    <header class="paper-bar sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-[var(--c-surface)] px-5 py-2">
      <RouterLink :to="back.to" class="inline-flex min-h-[1.5rem] items-center gap-1 text-sm text-[var(--c-accent)] hover:underline">
        <Icon name="next" class="rotate-180" />{{ back.label }}
      </RouterLink>
      <SegmentedControl
        v-model="language" class="ms-auto" :label="t('paper.language')"
        :options="[{ value: 'en', label: 'English', lang: 'en' }, { value: 'fa', label: 'فارسی', lang: 'fa' }]"
      />
      <slot name="actions" />
      <Button variant="primary" :disabled="ready === false" @click="print">{{ t('paper.print') }}</Button>
    </header>
    <article class="paper mx-auto my-6 flex flex-col gap-6 border bg-[var(--c-surface)] text-sm text-[var(--c-text)] shadow-[var(--shadow-md)]">
      <header class="flex items-start justify-between gap-6 border-b pb-4">
        <div class="min-w-0">
          <p class="text-xs text-[var(--c-text-muted)]">Quadrasense</p>
          <h1 class="mt-1 text-xl font-semibold text-pretty"><bdi>{{ title }}</bdi></h1>
          <slot name="lead" />
        </div>
        <p class="tabular shrink-0 text-base font-medium"><bdi dir="ltr">{{ number }}</bdi></p>
      </header>
      <slot />
    </article>
  </div>
</template>

<style>
.paper {
  inline-size: 210mm;
  max-inline-size: 100%;
  padding: 16mm;
  page: paper;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.paper :is(section, tr, li) {
  break-inside: avoid;
}
.paper h2 {
  break-after: avoid;
}
/* In the base layer, so that a page's own classes still win. */
@layer base {
  .paper table {
    inline-size: 100%;
  }
  .paper :is(thead, tbody tr) {
    border-block-end: 1px solid var(--c-border);
  }
  .paper :is(th, td) {
    padding-block: 0.3125rem;
    padding-inline: 0 0.75rem;
    font-weight: 400;
    text-align: start;
    vertical-align: top;
  }
  .paper :is(th, td):last-child {
    padding-inline-end: 0;
  }
  .paper thead th {
    color: var(--c-text-secondary);
    font-size: var(--text-xs);
    font-weight: 500;
    vertical-align: bottom;
  }
}
@page paper {
  size: A4 portrait;
  margin: 16mm;
}
@media print {
  .paper-bar {
    display: none !important;
  }
  .paper {
    inline-size: auto;
    margin: 0;
    padding: 0;
    border: 0;
    box-shadow: none;
  }
}
</style>
