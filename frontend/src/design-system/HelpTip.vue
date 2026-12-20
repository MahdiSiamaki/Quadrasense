<script setup lang="ts">
import { ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { reading, type ArticleId, type PartId } from '@/features/help/articles'
import { usePopover } from './usePopover'
import Icon from './Icon.vue'
import Button from './Button.vue'

defineOptions({ inheritAttrs: false })
/**
 * Proposal 5: a word that needs explaining, explained beside it - by click, Enter or a finger, never by hover - in one or
 * two sentences, and every one leads to the article that says the rest (W10: "every ? leads to an article that exists"),
 * at the part it names.
 */
const props = defineProps<{ label: string; text: string; article: ArticleId; part?: PartId; actionLabel?: string }>()
const { t } = useI18n()
const trigger = ref<HTMLButtonElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const id = useId()
const { open, home, place, close } = usePopover(trigger, panel)

function more() {
  if (!trigger.value) return
  close(false)
  reading.value = { id: props.article, part: props.part, trigger: trigger.value }
}
</script>

<template>
  <button
    ref="trigger" v-bind="$attrs" type="button"
    :aria-label="actionLabel || t('helpPanel.label', { label })"
    aria-haspopup="dialog" :aria-expanded="open" :aria-controls="open ? id : undefined"
    class="-m-1 inline-grid size-[1.5rem] shrink-0 place-items-center rounded-full align-middle text-[var(--c-text-muted)] hover:text-[var(--c-text)] aria-expanded:text-[var(--c-accent)]"
    @click="open = !open"
  >
    <Icon name="help" :size="15" />
  </button>
  <Teleport :to="home">
    <div
      v-if="open" :id="id" ref="panel" role="dialog" tabindex="-1"
      :aria-label="label" :aria-describedby="id + '-text'" :style="place"
      class="fixed z-50 w-[18rem] overflow-y-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 text-base font-normal text-[var(--c-text)] shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]"
    >
      <p class="font-medium">{{ label }}</p>
      <p :id="id + '-text'" class="mt-1 text-pretty whitespace-pre-line text-[var(--c-text-secondary)]"><slot>{{ text }}</slot></p>
      <template v-if="article">
        <a
          v-if="home.matches('dialog')" :href="'/help/' + article + (part ? '#' + part : '')" target="_blank" rel="noopener"
          class="mt-2 inline-flex min-h-[1.5rem] items-center gap-1 text-xs font-medium text-[var(--c-accent)] hover:underline"
        >{{ t('helpPanel.newTab') }}<Icon name="external" :size="13" /></a>
        <Button v-else variant="link" size="sm" class="mt-2 -ms-2" @click="more">
          {{ t('helpPanel.more') }}<Icon name="next" :size="13" />
        </Button>
      </template>
    </div>
  </Teleport>
</template>
