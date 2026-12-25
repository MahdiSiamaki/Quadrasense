<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import ArticleBlocks from '@/features/help/articles/ArticleBlocks.vue'
import type { Block } from '@/features/help/articles'
import type { TextConfig } from './config'

/**
 * Words on a dashboard (IM-02): why it exists, what to look at, whom to ask. The marks are the Help articles' own - bold,
 * a list, a link to one of this product's pages - and nothing else is read as a mark, so no picture, script or outside link
 * can come in with a text.
 */
const props = defineProps<WidgetViewProps<TextConfig>>()
const { t } = useI18n()

const blocks = computed<Block[]>(() => (props.instance.config.text ?? '').trim().split(/\n\s*\n/).filter(Boolean).flatMap((part) => {
  const lines = part.split('\n').map((line) => line.trim()).filter(Boolean)
  const out: Block[] = []
  for (const line of lines) {
    const item = /^[-•]\s+(.*)$/.exec(line)?.[1]
    const last = out.at(-1)
    if (item === undefined) out.push(line)
    else if (typeof last === 'object' && 'list' in last) last.list.push(item)
    else out.push({ list: [item] })
  }
  return out
}))
</script>

<template>
  <div dir="auto" class="text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">
    <ArticleBlocks v-if="blocks.length" :blocks="blocks" />
    <p v-else class="text-[var(--c-text-muted)]">{{ t('dashboard.cards.text.empty') }}</p>
  </div>
</template>
