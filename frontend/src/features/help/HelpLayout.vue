<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { articlesOf, isArticle, links, type TopicId } from './articles'
import { useArticles } from './articles/words'

/**
 * The frame of Help (W10). The Help Center's start takes the whole width; an article, and the API reference, stand beside
 * the list of their topic's articles: the topic first, then its smaller articles.
 *
 * Above the page, below the large breakpoint, the list wraps rather than scrolls: a row that scrolled hid the page being
 * read past its edge (the API reference, 2026-11-26).
 */
const { t } = useI18n()
const route = useRoute()
const messages = useArticles()

const topic = computed<TopicId | null>(() => {
  if (route.path === '/help/api-reference') return 'api'
  const id = route.params['id']
  return isArticle(id) ? links[id].topic : null
})

const items = computed(() => {
  if (!topic.value) return []
  const list = [topic.value, ...articlesOf(topic.value)].map((id) => ({ to: '/help/' + id, label: messages.value[id].title }))
  if (topic.value === 'api') list.push({ to: '/help/api-reference', label: t('pages.helpApi') })
  return list
})

const isCurrent = (to: string) => route.path === to
</script>

<template>
  <RouterView v-if="!topic" />
  <div v-else class="flex flex-col gap-6 lg:flex-row lg:gap-8">
    <aside class="shrink-0 lg:sticky lg:top-[calc(var(--header-h,0px)+1rem)] lg:w-56 lg:self-start">
      <nav :aria-label="t('helpCenter.ofTopic')">
        <ul class="-mx-1 flex flex-wrap gap-1 border-b pb-2 lg:mx-0 lg:flex-col lg:flex-nowrap lg:gap-0.5 lg:border-b-0 lg:pb-0">
          <li v-for="item in items" :key="item.to">
            <RouterLink
              :to="item.to"
              :aria-current="isCurrent(item.to) ? 'page' : undefined"
              class="block rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm font-medium"
              :class="isCurrent(item.to)
                ? 'bg-[var(--c-surface-sunken)] text-[var(--c-text)]'
                : 'text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]'"
            >
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>
    </aside>
    <section class="min-w-0 flex-1">
      <RouterView />
    </section>
  </div>
</template>
