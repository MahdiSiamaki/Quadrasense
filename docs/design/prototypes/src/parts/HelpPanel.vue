<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { articles, openArticle } from '../articles'
import { l } from '../useStage'
import Icon from './Icon.vue'

/** Proposal 5: the article beside the page, so reading it does not lose the work. The Help Center has the same one. */
const { t } = useI18n()
const article = computed(() => articles.value.find((a) => a.id === openArticle.value?.id))
const related = computed(() => articles.value.filter((a) => a.module === article.value?.module && a.id !== article.value?.id))
const panel = ref<HTMLElement | null>(null)
let before: HTMLElement | null = null
watch(openArticle, async (now, was) => {
  if (now && !was) before = document.activeElement as HTMLElement | null
  if (!now) return before?.focus()
  await nextTick()
  panel.value?.focus({ preventScroll: true })
  if (now.part) panel.value?.querySelector(`[data-part="${now.part}"]`)?.scrollIntoView({ block: 'start' })
})
const close = () => (openArticle.value = null)
</script>

<template>
  <aside v-if="article" ref="panel" tabindex="-1" :aria-label="l('Help', 'راهنما')" class="fixed inset-y-0 end-0 z-45 flex w-96 max-w-[90vw] flex-col border-s bg-[var(--c-surface)] shadow-[var(--shadow-md)] transition-[translate,opacity] duration-(--duration-dialog) ease-out focus:outline-none starting:opacity-0 motion-safe:ltr:starting:translate-x-4 motion-safe:rtl:starting:-translate-x-4" @keydown.esc="close">
    <header class="flex h-14 shrink-0 items-center gap-2 border-b ps-5 pe-3">
      <Icon name="book" class="text-[var(--c-text-muted)]" />
      <h2 class="min-w-0 flex-1 truncate text-sm font-semibold">{{ article.title }}</h2>
      <a href="#" class="grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :aria-label="l('Open in the Help Center', 'باز کردن در مرکز راهنما')" :title="l('Open in the Help Center', 'باز کردن در مرکز راهنما')" @click.prevent><Icon name="external" /></a>
      <button type="button" class="grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :aria-label="t('common.close')" @click="close"><Icon name="close" /></button>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
      <p class="text-base text-pretty">{{ article.short }}</p>
      <section v-for="p in article.parts" :key="p.id" :data-part="p.id" class="mt-5 scroll-mt-4">
        <h3 class="text-sm font-semibold">{{ p.title }}</h3>
        <p v-for="line in p.text" :key="line" class="mt-1.5 text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">{{ line }}</p>
      </section>
      <section v-if="related.length" class="mt-6 border-t pt-4">
        <h3 class="text-xs font-medium text-[var(--c-text-muted)]">{{ l('Related', 'مرتبط') }}</h3>
        <button v-for="r in related" :key="r.id" type="button" class="mt-1 flex h-8 w-full items-center justify-between rounded-[var(--radius-md)] px-2 -mx-2 text-start text-sm text-[var(--c-accent)] hover:bg-[var(--c-surface-hover)]" @click="openArticle = { id: r.id }">{{ r.title }}<Icon name="next" :size="14" class="rtl:-scale-x-100" /></button>
      </section>
    </div>
  </aside>
</template>
