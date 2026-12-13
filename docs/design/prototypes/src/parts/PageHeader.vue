<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { calendarOf } from '../calendars'
import { openArticle } from '../articles'
import { busy, l, late, n, stage } from '../useStage'
import Icon from './Icon.vue'
import Tabs from './Tabs.vue'

/**
 * Proposal 1: the one header of a page, in place of the bar, the title row and the tab row under it.
 *
 * From the start of the line: the page above, only where there is one; the page's own name, once; its help; what kind it
 * is. At the end: how current the data is, only where the page counts data, then the page's actions. The tabs are its
 * second line. The first line stays in view while the page scrolls.
 */
defineProps<{ title: string; parent?: string; article?: string; fresh?: boolean; tabs?: Array<{ id: string; label: string; count?: string }>; compact?: boolean }>()
const { t } = useI18n()
const tab = defineModel<string>('tab', { default: '' })
</script>

<template>
  <header class="sticky top-0 z-30 border-b bg-[var(--c-surface)]/90 backdrop-blur-sm" :style="tabs && !compact ? { top: 0 } : undefined">
    <div class="mx-auto flex min-h-14 w-full max-w-[1600px] items-center gap-x-3 gap-y-1 px-5" :class="[tabs && !compact ? 'pt-1.5' : '', tabs && compact ? '' : 'flex-wrap']">
      <nav v-if="parent" :aria-label="l('Breadcrumb', 'مسیر صفحه')" class="-me-1 flex items-center gap-2">
        <a href="#" class="rounded-[var(--radius-sm)] text-lg text-[var(--c-text-secondary)] hover:text-[var(--c-accent)]" :title="l('Back to the list as you left it', 'بازگشت به فهرست، همان‌طور که بود')" @click.prevent>{{ parent }}</a>
        <Icon name="next" class="text-[var(--c-text-muted)] rtl:-scale-x-100" />
      </nav>
      <div class="flex min-w-0 items-center gap-1.5" :class="tabs && compact ? 'shrink-0' : ''">
        <h1 class="min-w-0 text-lg font-semibold tracking-tight"><bdi class="truncate-name">{{ title }}</bdi></h1>
        <button v-if="article" type="button" class="grid size-7 shrink-0 place-items-center rounded-full text-[var(--c-text-muted)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]" :aria-label="l('Help for this page', 'راهنمای این صفحه')" :title="l('Help for this page', 'راهنمای این صفحه')" @click="openArticle = { id: article }"><Icon name="help" /></button>
        <slot name="badge" />
      </div>
      <Tabs v-if="tabs && compact" v-model="tab" :tabs="tabs" :label="title" tall class="ms-4 self-end" />
      <div class="ms-auto flex min-w-0 items-center gap-2" :class="tabs && compact ? 'shrink-0' : ''">
        <a v-if="busy" href="#" class="tabular inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click.prevent><span class="size-1.5 rounded-full bg-[var(--c-accent)] motion-safe:animate-pulse" /><span>{{ t('shell.uploading', { n: n(2), percent: stage.lang === 'fa' ? '۴۳٪' : '43%' }, 2) }}</span></a>
        <a v-if="fresh" href="#" class="tabular inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :title="l('Latest day imported. Open the Import Center.', 'آخرین روز واردشده. مرکز ورود داده را باز کنید.')" @click.prevent>
          <span class="size-1.5 rounded-full" :class="late ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'" /><span>{{ l('Data to', 'داده تا') }} {{ calendarOf(stage.lang).read('2026-12-12') }}<span v-if="late" class="font-medium text-[var(--c-warning-text)]"> · {{ l('2 days missing', '۲ روز کم است') }}</span></span>
        </a>
        <slot name="actions" />
      </div>
    </div>
    <Tabs v-if="tabs && !compact" v-model="tab" :tabs="tabs" :label="title" class="mx-auto w-full max-w-[1600px] px-5" />
  </header>
</template>
