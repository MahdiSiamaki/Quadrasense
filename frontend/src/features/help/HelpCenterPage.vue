<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Field from '@/design-system/Field.vue'
import Icon from '@/design-system/Icon.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import Search from '@/design-system/Search.vue'
import { formatFull } from '@/lib/format'
import { useFilterAddress, param } from '@/lib/useFilterAddress'
import glossary from './articles/glossary.json'
import { links, TOPICS, type ArticleId } from './articles'
import { plain, search } from './articles/search'
import { useArticles } from './articles/words'
import DateText from '@/design-system/DateText.vue'
import { RELEASES, useNews } from './news'

/**
 * The Help Center's start (W10, item 1): the search, the fourteen topics, what is easily misread and the word list. Open to
 * everyone signed in; an article's link to its page shows only to people who may open that page.
 */
const { t, locale } = useI18n()
const messages = useArticles()

const { unseen } = useNews()
const newest = RELEASES[0]
const words = ref('')
useFilterAddress({ q: param(words) })
const found = computed(() => search(messages.value, words.value))

const topicOf = (id: ArticleId) => messages.value[links[id].topic].title
const anchor = (id: ArticleId, part: string | null) => `/help/${id}${part ? '#' + part : ''}`

/** The first line of every article's "easily misread", topics first. */
const misread = computed(() =>
  (Object.keys(links) as ArticleId[]).flatMap((id) => {
    const part = messages.value[id].parts?.misread
    const first = typeof part === 'string' ? part : part?.[0]
    return first ? [{ id, text: plain(first) }] : []
  }).sort((a, b) => Number(!TOPICS.some((x) => x.id === b.id)) - Number(!TOPICS.some((x) => x.id === a.id))),
)

const other = computed(() => (locale.value === 'fa' ? 'en' : 'fa'))
const lang = computed(() => (locale.value === 'fa' ? 'fa' : 'en'))
</script>

<template>
  <PageHeader :title="t('pages.helpCenter')" />
  <div class="mx-auto flex max-w-6xl flex-col gap-6">
    <div class="mx-auto w-full max-w-2xl pt-2">
      <Field v-slot="{ control }" :label="t('helpCenter.search')">
        <Search v-bind="control" v-model="words" :placeholder="t('helpCenter.searchExample')" />
      </Field>
      <RouterLink v-if="newest && !words.trim()" to="/help/whats-new" class="mt-3 flex items-center gap-2 text-sm text-[var(--c-text-secondary)] hover:text-[var(--c-text)]">
        <span v-if="unseen" class="size-2 rounded-full bg-[var(--c-accent)]" aria-hidden="true" />
        <span><span class="font-medium text-[var(--c-accent)]">{{ t('news.title') }}</span>{{ ' · ' }}<DateText :value="newest.day" />{{ ' · ' }}<bdi>{{ newest.items[0]![lang].title }}</bdi></span>
      </RouterLink>
    </div>

    <section v-if="words.trim()" class="mx-auto w-full max-w-2xl" :aria-label="t('helpCenter.results')">
      <p class="mb-2 text-sm text-[var(--c-text-secondary)]" role="status">
        {{ found.length ? t('helpCenter.found', { n: formatFull(found.length) }, found.length) : t('helpCenter.nothing') }}
      </p>
      <ul v-if="found.length" class="divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
        <li v-for="f in found" :key="f.id">
          <RouterLink :to="anchor(f.id, f.part)" class="block px-4 py-3 hover:bg-[var(--c-surface-hover)]">
            <span class="flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-[var(--c-accent)]">
              <span>{{ messages[f.id].title }}</span>
              <span class="text-xs font-normal text-[var(--c-text-muted)]">{{ topicOf(f.id) }}</span>
            </span>
            <span class="mt-0.5 line-clamp-2 text-sm text-[var(--c-text-secondary)]">{{ f.text }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <template v-else>
      <section :aria-label="t('helpCenter.topics')">
        <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <li v-for="topic in TOPICS" :key="topic.id" class="flex">
            <RouterLink
              :to="'/help/' + topic.id"
              class="flex w-full flex-col gap-1.5 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 transition-colors hover:border-[var(--c-border-strong)] hover:bg-[var(--c-surface-hover)]"
            >
              <span class="flex items-center gap-2 text-sm font-semibold text-[var(--c-text)]">
                <NavIcon v-if="topic.nav" :name="topic.nav" :size="18" class="text-[var(--c-text-muted)]" />
                <Icon v-else-if="topic.icon" :name="topic.icon" :size="18" class="text-[var(--c-text-muted)]" />
                <span>{{ messages[topic.id].title }}</span>
              </span>
              <span class="text-sm text-[var(--c-text-secondary)]">{{ messages[topic.id].short }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <div class="grid gap-5 lg:grid-cols-2">
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ t('helpCenter.misread') }}</h2>
          <ul class="divide-y">
            <li v-for="m in misread" :key="m.id" class="px-4 py-2.5 text-sm">
              <RouterLink :to="anchor(m.id, 'misread')" class="font-medium text-[var(--c-accent)] hover:underline">{{ messages[m.id].title }}</RouterLink>
              <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ m.text }}</p>
            </li>
          </ul>
        </section>
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ t('helpCenter.words') }}</h2>
          <dl class="divide-y">
            <div v-for="entry in glossary" :key="entry.en" class="px-4 py-2.5 text-sm">
              <dt class="flex flex-wrap items-baseline gap-x-2">
                <span class="font-medium text-[var(--c-text)]">{{ entry[lang] }}</span>
                <span :lang="other" class="text-xs text-[var(--c-text-muted)]"><bdi>{{ entry[other] }}</bdi></span>
              </dt>
              <dd class="mt-0.5 text-[var(--c-text-secondary)]">{{ entry.text[lang] }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </template>
  </div>
</template>
