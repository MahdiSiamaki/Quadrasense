<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { articles, openArticle } from '../articles'
import { l } from '../useStage'
import { usePopover } from '../usePopover'
import Icon from './Icon.vue'

/**
 * Proposal 5: a word that needs explaining, explained beside it. A button, not a hover: it opens by click, Enter or a
 * finger, stays until closed, and leads to the whole article. At most two sentences. It is the only help mark there is: the
 * one beside a page's name and the one on a figure are this one.
 *
 * Inside a dialog the article opens in a new browser tab: the side panel belongs to the page, which is out of reach there.
 */
defineOptions({ inheritAttrs: false })
const props = defineProps<{ article: string; part?: string; text?: string; label?: string }>()
const trigger = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
const { open, home, place, close } = usePopover(trigger, card)
const id = useId()
const article = computed(() => articles.value.find((a) => a.id === props.article))
const aside = computed(() => home.value === document.body)
const link = 'mt-2 -mx-1 inline-flex h-6 items-center gap-1 rounded-[var(--radius-sm)] px-1 text-xs font-medium text-[var(--c-accent)] hover:underline'
function more() {
  close(false)
  openArticle.value = { id: props.article, part: props.part }
}
</script>

<template>
  <button v-bind="$attrs" ref="trigger" type="button" class="-m-1 inline-grid size-6 shrink-0 place-items-center rounded-full align-middle text-[var(--c-text-muted)] hover:text-[var(--c-text)] aria-expanded:text-[var(--c-accent)]" :aria-label="`${l('Help', 'راهنما')}: ${label ?? article?.title}`" :aria-expanded="open" :aria-controls="id" @click="open = !open">
    <Icon name="help" :size="15" />
  </button>
  <Teleport :to="home">
    <div v-if="open" :id="id" ref="card" role="dialog" :aria-label="label ?? article?.title" :aria-describedby="`${id}-text`" :style="place" class="fixed z-50 w-72 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 text-sm font-normal shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]">
      <p class="font-medium">{{ label ?? article?.title }}</p>
      <p :id="`${id}-text`" class="mt-1 text-pretty text-[var(--c-text-secondary)]">{{ text ?? article?.short }}</p>
      <button v-if="aside" type="button" :class="link" @click="more">{{ l('Read more', 'بیشتر بخوانید') }}<Icon name="next" :size="13" class="rtl:-scale-x-100" /></button>
      <a v-else href="#view=help&page=center" target="_blank" :class="link">{{ l('Read more in a new tab', 'بیشتر بخوانید، در زبانهٔ جدید مرورگر') }}<Icon name="external" :size="13" /></a>
    </div>
  </Teleport>
</template>
