<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import DateText from '@/design-system/DateText.vue'
import PageHeader from '@/design-system/PageHeader.vue'
import { useMayOpen } from './articles/mayOpen'
import { RELEASES, useNews } from './news'

/** What each release brought, for the people who use it: what it is and where it stands. The changelog has the rest. */
const { t, locale } = useI18n()
const mayOpen = useMayOpen()
const { markSeen } = useNews()
const lang = computed(() => (locale.value === 'fa' ? 'fa' : 'en'))
// Somebody who may not open a page is not told of it.
const releases = computed(() => RELEASES.map((r) => ({ ...r, items: r.items.filter((i) => mayOpen(i.to)) })).filter((r) => r.items.length))
onMounted(markSeen)
</script>

<template>
  <PageHeader :title="t('news.title')" :parent="{ label: t('pages.helpCenter'), to: '/help' }" :help="t('news.help')" />
  <div class="mx-auto flex max-w-3xl flex-col gap-6">
    <section v-for="release in releases" :key="release.day" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]" :aria-labelledby="`news-${release.day}`">
      <h2 :id="`news-${release.day}`" class="border-b px-4 py-2.5 text-sm font-semibold"><DateText :value="release.day" /></h2>
      <ul class="divide-y">
        <li v-for="item in release.items" :key="item.to + item.en.title" class="px-4 py-3 text-sm">
          <RouterLink :to="item.to" class="font-medium text-[var(--c-accent)] hover:underline">{{ item[lang].title }}</RouterLink>
          <p class="mt-0.5 text-pretty text-[var(--c-text-secondary)]">{{ item[lang].text }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>
