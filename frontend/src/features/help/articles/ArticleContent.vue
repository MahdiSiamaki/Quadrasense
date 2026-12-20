<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '@/design-system/Button.vue'
import Icon from '@/design-system/Icon.vue'
import ArticleBlocks from './ArticleBlocks.vue'
import { useArticles } from './words'
import { links, PARTS, type ArticleId } from './index'

/**
 * One article's words: its summary, then its parts in their order (or a guide's own sections), each under a heading with
 * an anchor, then the articles beside it. Beside a page, in the side panel, it opens at the part it was asked for.
 */
const props = defineProps<{ id: ArticleId; panel?: boolean; part?: string }>()
defineEmits<{ related: [id: ArticleId] }>()
const { t } = useI18n()
const messages = useArticles()
const article = computed(() => messages.value[props.id])

/** The parts or sections in reading order, each with its anchor and heading. */
const sections = computed(() => {
  const a = article.value
  if (a.sections) return a.sections.map((s) => ({ id: s.id, title: s.title, blocks: s.blocks }))
  return PARTS.filter((p) => a.parts?.[p]).map((p) => ({ id: p, title: t(`helpPanel.parts.${p}`), blocks: a.parts![p]! }))
})
defineExpose({ sections })

const root = ref<HTMLElement>()
onMounted(async () => {
  if (!props.part) return
  await nextTick()
  root.value?.querySelector(`[data-part="${props.part}"]`)?.scrollIntoView({ block: 'start' })
})
</script>

<template>
  <article ref="root" class="text-base leading-relaxed text-[var(--c-text-secondary)]">
    <p class="text-pretty text-[var(--c-text)]">{{ article.short }}</p>
    <section v-for="s in sections" :id="panel ? undefined : s.id" :key="s.id" :data-part="s.id" class="mt-6 scroll-mt-[calc(var(--header-h,0px)+1rem)]">
      <component :is="panel ? 'h3' : 'h2'" v-if="s.title" class="mb-1.5 text-base font-semibold text-[var(--c-text)]">{{ s.title }}</component>
      <div class="text-pretty"><ArticleBlocks :blocks="s.blocks" /></div>
    </section>
    <footer v-if="links[id].related?.length" class="mt-7 border-t pt-4">
      <component :is="panel ? 'h3' : 'h2'" class="text-xs font-medium text-[var(--c-text-muted)]">{{ t('helpPanel.related') }}</component>
      <ul class="mt-1 flex flex-col items-start">
        <li v-for="other in links[id].related" :key="other">
          <Button v-if="panel" variant="link" @click="$emit('related', other)">{{ messages[other].title }}<Icon name="next" class="rtl:-scale-x-100" /></Button>
          <RouterLink v-else class="inline-flex min-h-6 items-center font-medium text-[var(--c-accent)] hover:underline" :to="'/help/' + other">{{ messages[other].title }}</RouterLink>
        </li>
      </ul>
    </footer>
  </article>
</template>
