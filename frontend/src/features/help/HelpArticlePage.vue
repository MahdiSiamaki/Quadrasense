<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '@/design-system/PageHeader.vue'
import ArticleContent from './articles/ArticleContent.vue'
import { links, type ArticleId } from './articles'
import { useArticles } from './articles/words'
import { useMayOpen } from './articles/mayOpen'
import { ownTitle } from '@/router/pageTitle'

/**
 * An article of the Help Center at its own address, `/help/<id>`: its words, and beside them the parts it has, each a
 * link to its anchor. A part named in the address (`#how`) is where it opens, even when the article arrives after the
 * router has scrolled.
 */
const props = defineProps<{ id: ArticleId }>()
const { t } = useI18n()
const messages = useArticles()
const route = useRoute()
const content = ref<InstanceType<typeof ArticleContent>>()
/** The parts with a heading, for the list beside the article. */
const sections = computed(() => (content.value?.sections ?? []).filter((s) => s.title))
const mayOpen = useMayOpen()
/** The page the article explains, for a person who may open it and is not already there. */
const page = computed(() => {
  const to = links[props.id].page
  return to && to !== route.path && mayOpen(to) ? to : null
})

async function toAnchor() {
  await nextTick()
  const part = route.hash.slice(1)
  if (part) document.getElementById(part)?.scrollIntoView({ block: 'start' })
}
onMounted(toAnchor)
watch(() => [props.id, route.hash], toAnchor)

// The tab carries the article's own title, in the page's language, not "Help Center" for every article.
watchEffect(() => {
  ownTitle.value = { path: route.path, title: `${messages.value[props.id].title} · ${t('pages.helpCenter')}` }
})
onBeforeUnmount(() => {
  if (ownTitle.value?.path === route.path) ownTitle.value = null
})
</script>

<template>
  <PageHeader :title="messages[id].title" :parent="{ label: t('pages.helpCenter'), to: '/help' }" />
  <div class="grid gap-8 xl:grid-cols-[minmax(0,44rem)_11rem]">
    <div class="min-w-0 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-6 py-5 lg:px-8 lg:py-7">
      <ArticleContent :id="id" ref="content" :key="id" />
      <p v-if="page" class="mt-6 border-t pt-4 text-sm">
        <RouterLink :to="page" class="inline-flex min-h-6 items-center font-medium text-[var(--c-accent)] hover:underline">{{ t('helpCenter.openPage') }}</RouterLink>
      </p>
    </div>
    <nav v-if="sections.length > 1" :aria-label="t('helpCenter.onThisPage')" class="hidden self-start text-sm xl:sticky xl:top-[calc(var(--header-h,0px)+1.25rem)] xl:block">
      <p class="pb-1 text-xs font-medium text-[var(--c-text-muted)]">{{ t('helpCenter.onThisPage') }}</p>
      <ul>
        <li v-for="s in sections" :key="s.id">
          <a :href="'#' + s.id" class="flex min-h-8 items-center text-[var(--c-text-secondary)] hover:text-[var(--c-text)]">{{ s.title }}</a>
        </li>
      </ul>
    </nav>
  </div>
</template>
