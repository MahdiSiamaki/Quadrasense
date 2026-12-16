<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import { l, stage } from '../useStage'
import HelpTip from './HelpTip.vue'
import Icon from './Icon.vue'

/**
 * A dashboard card, as it is today (`old`: a fixed height, its own scrollbar, its notes inside) and as proposed: as tall
 * as its content, never a scrollbar inside it, its window written out, its method behind the help mark.
 */
defineProps<{
  title: string
  /** The days a rule counts, in words: in place of "Fixed rule window", which says that there is one but not which. */
  span?: string
  article?: string
  part?: string
  tip?: string
  old?: boolean
  height?: number
  failed?: boolean
}>()
</script>

<template>
  <section class="flex min-w-0 flex-col rounded-[var(--radius-lg)] border bg-[var(--c-surface)]" :style="old && height ? { height: `${height}px` } : undefined">
    <header class="flex shrink-0 items-center gap-1.5 border-b px-4" :class="old ? 'py-2.5' : 'min-h-11 py-1.5'">
      <h2 class="min-w-0 text-sm font-semibold"><bdi :class="old ? 'truncate-name' : 'title-lines'">{{ title }}</bdi></h2>
      <HelpTip v-if="article && !old" :article="article" :part="part" :label="title" :text="tip" />
      <span v-if="span && old" class="ms-auto rounded-full border px-2 py-0.5 text-2xs font-medium text-[var(--c-text-secondary)]">{{ l('Fixed rule window', 'بازهٔ ثابت قاعده') }}</span>
      <span v-else-if="span" class="tabular ms-auto text-xs whitespace-nowrap text-[var(--c-text-secondary)]">{{ span }}</span>
      <button type="button" class="-me-1.5 grid size-7 shrink-0 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :class="span ? '' : 'ms-auto'" :aria-label="`${l('Actions for', 'کارهای')} ${title}`"><Icon name="more" /></button>
    </header>
    <div v-if="failed" class="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
      <Icon name="warning" :size="20" class="text-[var(--c-danger-text)]" />
      <p class="text-sm">{{ l('This card could not be loaded. The rest of the dashboard is not affected.', 'این کارت بارگذاری نشد. بقیهٔ داشبورد مشکلی ندارد.') }}</p>
      <Button size="sm" @click="stage.state = 'ready'">{{ l('Try again', 'تلاش دوباره') }}</Button>
    </div>
    <div v-else class="flex flex-1 flex-col px-4 py-3" :class="old ? 'min-h-0 overflow-auto' : ''"><slot /></div>
    <footer v-if="$slots.footer && !failed" class="flex min-h-10 shrink-0 items-center gap-3 px-4 text-xs text-[var(--c-text-secondary)]" :class="old ? 'pb-2' : 'border-t'"><slot name="footer" /></footer>
  </section>
</template>
