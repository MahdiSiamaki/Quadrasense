<script lang="ts">
export interface FilterChip {
  text: string
  remove: () => void
  more?: boolean
}
</script>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatFull } from '@/lib/format'
import Button from './Button.vue'
import Icon from './Icon.vue'
import IconButton from './IconButton.vue'

const props = defineProps<{
  chips?: readonly (FilterChip | false | '' | null | undefined)[]
  layout?: 'logs' | 'audit' | 'risk' | 'view' | 'images'
  clearAll?: () => void
}>()
const { t } = useI18n()
const expanded = ref(false)
const moreId = useId()
const bar = ref<HTMLElement>()
const active = computed(() => (props.chips ?? []).filter((c): c is FilterChip => !!c))
const hidden = computed(() => active.value.filter(c => c.more).length)

async function clear(chip?: FilterChip) {
  const index = chip ? active.value.indexOf(chip) : 0
  if (!chip && props.clearAll) props.clearAll()
  else for (const item of chip ? [chip] : active.value) item.remove()
  await nextTick()
  const buttons = bar.value?.querySelectorAll<HTMLButtonElement>('[role="group"][data-chips] button')
  const target = buttons?.[Math.min(index, buttons.length - 1)]
    ?? bar.value?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), button:not([disabled])')
  target?.focus()
}
</script>

<template>
  <section ref="bar" data-filters class="min-w-0"
    :class="layout === 'view' ? 'flex flex-wrap items-end gap-x-5 gap-y-2' : 'rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4'"
    :aria-label="t(layout === 'view' ? 'filterBar.view' : 'filterBar.title')">
    <div
      class="flex flex-wrap items-end gap-3"
      :class="{
        'lg:grid-cols-[minmax(0,2fr)_minmax(12.5rem,1.2fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_auto]': layout === 'logs',
        'lg:grid-cols-[minmax(0,2fr)_minmax(12.5rem,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]': layout === 'audit',
        'lg:grid-cols-[repeat(4,minmax(0,1fr))_max-content]': layout === 'images',
        'lg:flex-nowrap lg:items-start': layout === 'risk',
        'lg:grid lg:grid-flow-col lg:auto-cols-fr': layout !== 'risk' && layout !== 'view',
      }"
    >
      <slot />
      <!-- On a row that starts at its labels, a box stands beside the controls and not beside their labels. -->
      <div v-if="$slots.check" class="flex min-h-(--control-h) items-center" :class="{ 'text-xs lg:mt-[calc(1lh+var(--field-gap))]': layout === 'risk' }"><slot name="check" /></div>
      <Button v-if="$slots.more" class="h-(--control-h)" :aria-expanded="expanded" :aria-controls="moreId" @click="expanded = !expanded">
        <Icon name="filter" :size="15" />{{ t('filterBar.more') }}
        <span v-if="hidden" class="tabular grid size-4.5 place-items-center rounded-full bg-[var(--c-accent)] text-2xs text-[var(--c-accent-text)]">{{ formatFull(hidden) }}</span>
        <Icon name="down" :size="14" class="motion-safe:transition-transform motion-safe:duration-(--duration-popover)" :class="{ 'rotate-180': expanded }" />
      </Button>
    </div>
    <div
      v-if="$slots.more" v-show="expanded" :id="moreId"
      class="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3 border-t pt-4 lg:grid"
      :class="layout === 'logs' ? 'lg:grid-cols-[1fr_1fr_1fr_auto_auto]' : 'lg:grid-cols-5'"
    ><slot name="more" /></div>
    <div v-if="active.length || $slots.fixed" data-chips class="flex flex-wrap items-center gap-2" :class="layout === 'view' ? 'min-h-(--control-h)' : 'mt-3'" role="group" :aria-label="t('filterBar.active')">
      <slot name="fixed" />
      <span v-for="(chip, i) in active" :key="i" class="inline-flex h-6 max-w-full items-center gap-1 rounded-full bg-[var(--c-accent-subtle)] ps-2.5 text-xs text-[var(--c-accent)]">
        <bdi class="truncate-name">{{ chip.text }}</bdi>
        <IconButton icon="close" :size="24" :icon-size="12" :label="t('filterBar.remove', { text: chip.text })" @click="clear(chip)" />
      </span>
      <button v-if="active.length" type="button" class="h-6 rounded-[var(--radius-sm)] px-1.5 text-xs font-medium text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click="clear()">
        {{ t('actions.clearAll') }}
      </button>
    </div>
    <slot name="note" />
  </section>
</template>
