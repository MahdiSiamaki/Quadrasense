<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { closeArticle, reading } from '@/features/help/articles'
import { useArticles } from '@/features/help/articles/words'
import ArticleContent from '@/features/help/articles/ArticleContent.vue'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

const messages = useArticles()
const panel = ref<HTMLElement>()
const { t } = useI18n()
watch(reading, async () => {
  await nextTick()
  panel.value?.focus({ preventScroll: true })
}, { immediate: true })
</script>

<template>
  <aside
    v-if="reading" ref="panel" tabindex="-1" :aria-label="t('nav.help')"
    class="fixed inset-y-0 end-0 z-45 flex w-[24rem] max-w-[90vw] flex-col border-s bg-[var(--c-surface)] shadow-[var(--shadow-md)] transition-[translate,opacity] duration-(--duration-dialog) ease-out focus:outline-none starting:opacity-0 motion-safe:ltr:starting:translate-x-4 motion-safe:rtl:starting:-translate-x-4"
    @keydown.esc.stop.prevent="closeArticle()"
  >
    <header class="flex h-[3.5rem] shrink-0 items-center gap-2 border-b ps-5 pe-3">
      <Icon name="book" class="text-[var(--c-text-muted)]" />
      <h2 class="min-w-0 flex-1 text-base font-semibold"><bdi class="truncate-name">{{ messages[reading.id].title }}</bdi></h2>
      <RouterLink
        :to="'/help/' + reading.id + (reading.part ? '#' + reading.part : '')" :aria-label="t('helpPanel.center')"
        class="grid size-[2rem] place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]"
        @click="closeArticle(false)"
      ><Icon name="external" /></RouterLink>
      <IconButton icon="close" :label="t('common.close')" @click="closeArticle()" />
    </header>
    <div :key="reading.id + (reading.part ?? '')" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
      <ArticleContent :id="reading.id" panel :part="reading.part" @related="reading = { id: $event, trigger: reading.trigger }" />
    </div>
  </aside>
</template>
