<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BrandMark from '@/design-system/BrandMark.vue'
import NavIcon, { type NavIconName } from '@/design-system/NavIcon.vue'
import { calendarOf } from '../calendars'
import { busy, l, late, n, stage } from '../useStage'
import Icon from './Icon.vue'

/**
 * The application's frame: today's sidebar (ADR-034, unchanged by any proposal except where a view says so) and either
 * today's bar with its breadcrumb, or nothing, where the page brings its own header.
 */
const props = withDefaults(defineProps<{ current: string; crumbs?: string[]; bar?: boolean; sub?: Array<{ key: string; label: string; current?: boolean }>; through?: string }>(), { through: '2026-12-12' })
const { t } = useI18n()
const groups: Array<{ key: string; items: NavIconName[] }> = [
  { key: 'insights', items: ['dashboard', 'devices', 'explorer', 'planning', 'risk'] },
  { key: 'data', items: ['imports', 'quality', 'monitoring'] },
]
const rail = ref(false)
const measure = () => (rail.value = innerWidth < 1440)
onMounted(() => { measure(); addEventListener('resize', measure) })
onBeforeUnmount(() => removeEventListener('resize', measure))
const row = (key: string) => key === props.current ? 'bg-[var(--c-surface-sunken)] text-[var(--c-text)]' : 'text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]'
</script>

<template>
  <div class="flex min-h-dvh">
    <aside class="sticky top-0 z-40 h-dvh shrink-0 border-e bg-[var(--c-surface)]" :class="rail ? 'w-18' : 'w-66'">
      <nav class="flex h-full flex-col" :aria-label="t('nav.main')">
        <div class="flex shrink-0 items-center gap-2.5 overflow-hidden border-b" :class="[bar ? 'h-13' : 'h-14', rail ? 'justify-center' : 'ps-4.5 pe-3']">
          <BrandMark :size="28" />
          <span v-if="!rail" class="flex min-w-0 flex-col leading-tight"><span class="text-sm font-semibold tracking-tight">Quadrasense</span><span class="truncate text-2xs text-[var(--c-text-muted)]">{{ t('shell.subtitle') }}</span></span>
        </div>
        <div class="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-3">
          <div v-for="(group, index) in groups" :key="group.key" class="flex flex-col gap-0.5">
            <p v-if="!rail" class="flex h-7 items-center px-3 text-2xs font-semibold tracking-wider text-[var(--c-text-muted)] uppercase">{{ t(`shell.groups.${group.key}`) }}</p>
            <div v-else-if="index" class="mx-3 mb-2 border-t" />
            <template v-for="item in group.items" :key="item">
              <a href="#" class="relative flex h-10 items-center rounded-[var(--radius-md)] text-sm font-medium transition-colors" :class="[rail ? 'justify-center' : 'gap-3 px-3', row(item)]" :aria-current="item === current ? 'page' : undefined" :title="rail ? t(`nav.${item}`) : undefined" @click.prevent>
                <span v-if="item === current" class="absolute -start-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-e-full bg-[var(--c-accent)]" />
                <NavIcon :name="item" :class="item === current ? 'text-[var(--c-accent)]' : ''" />
                <span :class="rail ? 'sr-only' : 'truncate'">{{ t(`nav.${item}`) }}</span>
              </a>
              <template v-if="item === current && sub && !rail">
                <a v-for="s in sub" :key="s.key" href="#" class="ms-8 flex h-8 items-center rounded-[var(--radius-md)] px-3 text-sm" :class="s.current ? 'font-medium text-[var(--c-accent)]' : 'text-[var(--c-text-secondary)] hover:text-[var(--c-text)]'" @click.prevent>{{ s.label }}</a>
              </template>
            </template>
          </div>
        </div>
        <div class="flex shrink-0 flex-col gap-0.5 border-t px-3 py-2.5">
          <a v-for="item in (['help', 'settings'] as NavIconName[])" :key="item" href="#" class="relative flex h-10 items-center rounded-[var(--radius-md)] text-sm font-medium" :class="[rail ? 'justify-center' : 'gap-3 px-3', row(item)]" @click.prevent>
            <span v-if="item === current" class="absolute -start-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-e-full bg-[var(--c-accent)]" />
            <NavIcon :name="item" :class="item === current ? 'text-[var(--c-accent)]' : ''" /><span :class="rail ? 'sr-only' : ''">{{ t(`nav.${item}`) }}</span>
          </a>
          <div class="flex h-12 items-center rounded-[var(--radius-md)]" :class="rail ? 'justify-center' : 'gap-3 px-2'">
            <span class="grid size-7 place-items-center rounded-full bg-[var(--c-surface-sunken)] text-2xs font-semibold">SK</span>
            <span v-if="!rail" class="min-w-0 leading-tight"><span class="block truncate text-sm font-medium">{{ l('Sara Karimi', 'سارا کریمی') }}</span><span class="block truncate text-2xs text-[var(--c-text-muted)]">sara.karimi</span></span>
          </div>
        </div>
      </nav>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header v-if="bar" class="sticky top-0 z-30 flex min-h-13 items-center gap-3 border-b bg-[var(--c-surface)]/85 px-5 backdrop-blur-sm">
        <ol class="flex min-w-0 items-center gap-1.5 text-sm">
          <li v-for="(crumb, index) in crumbs" :key="crumb" class="flex items-center gap-1.5">
            <a v-if="index < crumbs!.length - 1" href="#" class="text-[var(--c-text-secondary)] hover:text-[var(--c-text)]" @click.prevent>{{ crumb }}</a>
            <span v-else class="font-medium">{{ crumb }}</span>
            <Icon v-if="index < crumbs!.length - 1" name="next" :size="14" class="text-[var(--c-text-muted)] rtl:-scale-x-100" />
          </li>
        </ol>
        <a v-if="busy" href="#" class="tabular ms-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs text-[var(--c-text-secondary)]" @click.prevent><span class="size-1.5 rounded-full bg-[var(--c-accent)] motion-safe:animate-pulse" />{{ t('shell.uploading', { n: n(2), percent: stage.lang === 'fa' ? '۴۳٪' : '43%' }, 2) }}</a>
        <span class="inline-flex items-center gap-1.5 text-2xs text-[var(--c-text-muted)]" :class="busy ? '' : 'ms-auto'" :title="late ? t('shell.dataThroughTitle', 2) : undefined"><span class="size-1.5 rounded-full" :class="late ? 'bg-[var(--c-warning)]' : 'bg-[var(--c-success)]'" />{{ t('shell.dataThrough', { date: calendarOf(stage.lang).read(through) }) }}</span>
      </header>
      <slot name="header" />
      <main class="mx-auto w-full max-w-[1600px] flex-1 px-5" :class="bar ? 'py-6' : 'pt-5 pb-8'"><slot /></main>
    </div>
  </div>
</template>
