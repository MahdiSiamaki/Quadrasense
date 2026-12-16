<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { calendarOf } from '../calendars'
import { busy, l, late, n, stage } from '../useStage'
import HelpTip from './HelpTip.vue'
import Icon from './Icon.vue'
import Tabs, { type Tab } from './Tabs.vue'

/**
 * Proposal 1: the one header of a page, in place of the bar, the title row and the tab row under it.
 *
 * From the start of the line: the page above, only where there is one; the page's own name, once; its help; what kind it
 * is. At the end: how current the data is, only where the page counts data, then the page's actions. The tabs are its
 * second line. It stays in view while the page scrolls, and it says how high it is (`--header-h`), so what sticks or is
 * scrolled to under it never has to guess.
 *
 * Its ground is a layer of its own. A blur on the header itself would hold every fixed panel that opens from inside it.
 */
defineProps<{ title: string; parent?: string; article?: string; fresh?: boolean; tabs?: Tab[] }>()
const { t } = useI18n()
const tab = defineModel<string>('tab', { default: '' })

const root = ref<HTMLElement | null>(null)
const page = document.documentElement
const observer = new ResizeObserver(() => root.value && page.style.setProperty('--header-h', `${root.value.offsetHeight}px`))
onMounted(() => observer.observe(root.value!))
onBeforeUnmount(() => {
  observer.disconnect()
  page.style.removeProperty('--header-h')
})
</script>

<template>
  <header ref="root" class="sticky top-0 z-30">
    <div class="absolute inset-0 -z-1 border-b bg-[var(--c-surface)]/90 backdrop-blur-sm" aria-hidden="true" />
    <div class="mx-auto flex min-h-14 w-full max-w-[1600px] items-center gap-x-3 px-5" :class="tabs ? 'pt-1.5' : ''">
      <nav v-if="parent" :aria-label="t('shell.breadcrumb')" class="-me-1 flex shrink-0 items-center gap-2">
        <a href="#" class="rounded-[var(--radius-sm)] text-lg text-[var(--c-text-secondary)] hover:text-[var(--c-accent)]" @click.prevent>{{ parent }}</a>
        <Icon name="next" class="text-[var(--c-text-muted)] rtl:-scale-x-100" />
      </nav>
      <div class="flex min-w-0 items-center gap-1.5">
        <h1 class="min-w-0 text-lg font-semibold tracking-tight"><bdi class="truncate-name">{{ title }}</bdi></h1>
        <HelpTip v-if="article" :article="article" :label="title" />
        <slot name="badge" />
      </div>
      <div class="ms-auto flex shrink-0 items-center gap-2">
        <a v-if="busy" href="#" class="tabular inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click.prevent><span class="size-1.5 rounded-full bg-[var(--c-accent)] motion-safe:animate-pulse" /><span>{{ t('shell.uploading', { n: n(2), percent: stage.lang === 'fa' ? '۴۳٪' : '43%' }, 2) }}</span></a>
        <a v-if="fresh" href="#" class="tabular inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click.prevent>
          <span class="size-1.5 rounded-full" :class="late ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'" aria-hidden="true" /><span>{{ l('Data through', 'داده تا') }} {{ calendarOf(stage.lang).read('2026-12-12') }}<span v-if="late" class="font-medium text-[var(--c-warning-text)]"> · {{ l('2 days missing', '۲ روز کم است') }}</span></span>
        </a>
        <slot name="actions" />
      </div>
    </div>
    <Tabs v-if="tabs" v-model="tab" :tabs="tabs" :label="title" class="mx-auto w-full max-w-[1600px] px-5" />
  </header>
</template>
