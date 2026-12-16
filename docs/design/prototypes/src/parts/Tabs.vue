<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { l } from '../useStage'

/**
 * Proposal 2: the one way to move between the parts of a page.
 *
 * Each tab is a link, because each has an address: it opens in a new browser tab, Back returns to it, and a colleague
 * can be sent to it. One underline moves to the chosen tab (200 ms, at once with reduced motion). A row longer than its
 * place scrolls, with the chosen tab in view. SegmentedControl stays for another thing: the same data seen another way.
 *
 * `local` is for the parts that may not have an address, because an identifier would stand in it (Simple Explorer's
 * Details, Relationships and History). It looks the same, and the arrow keys move along it as in any list of tabs.
 *
 * A tab is never switched off. `quiet` mutes one whose data is not there yet: it opens, and its page says why it is empty.
 * A part the reader may not see has no tab.
 */
export interface Tab {
  id: string
  label: string
  count?: string
  quiet?: boolean
}
const props = defineProps<{ tabs: Tab[]; label: string; local?: boolean }>()
const current = defineModel<string>({ required: true })

const row = ref<HTMLElement | null>(null)
const bar = ref({ left: 0, width: 0, moved: false })
/** How far each end fades: only where tabs are hidden past it. */
const fade = ref<Record<string, string>>({})

function edges() {
  const el = row.value
  if (!el) return
  const gone = Math.abs(el.scrollLeft)
  fade.value = { '--fade-start': gone > 1 ? '32px' : '0px', '--fade-end': el.scrollWidth - el.clientWidth - gone > 1 ? '32px' : '0px' }
}

async function measure(moved: boolean) {
  await nextTick()
  const at = row.value?.querySelector<HTMLElement>('[data-on]')
  if (!at || !row.value) return
  edges()
  bar.value = { left: at.offsetLeft, width: at.offsetWidth, moved }
  if (moved) at.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
const observer = new ResizeObserver(() => measure(false))
/** The tabs are watched and not only their row: the Persian face arrives after the first drawing and changes their widths. */
function watchTabs() {
  observer.disconnect()
  if (!row.value) return
  observer.observe(row.value)
  for (const tab of row.value.querySelectorAll('[data-tab]')) observer.observe(tab)
}
onMounted(watchTabs)
onBeforeUnmount(() => observer.disconnect())
watch(current, () => measure(true))
watch(() => props.tabs, watchTabs, { flush: 'post' })

/** `local` only: the left and right arrows follow the eye, so in Persian the left one goes on. */
async function along(event: KeyboardEvent) {
  if (!props.local) return
  const on = getComputedStyle(row.value!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const back = on === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'
  const at = props.tabs.findIndex((tab) => tab.id === current.value)
  const last = props.tabs.length - 1
  const to = { [on]: at === last ? 0 : at + 1, [back]: at === 0 ? last : at - 1, Home: 0, End: last }[event.key]
  if (to === undefined) return
  event.preventDefault()
  current.value = props.tabs[to]!.id
  await nextTick()
  row.value?.querySelector<HTMLElement>('[data-on]')?.focus()
}
</script>

<template>
  <component :is="local ? 'div' : 'nav'" :aria-label="local ? undefined : label" class="min-w-0">
    <div ref="row" class="scroll-fade relative flex gap-1" :style="fade" :role="local ? 'tablist' : undefined" :aria-label="local ? label : undefined" @scroll.passive="edges" @keydown="along">
      <component
        :is="local ? 'button' : 'a'"
        v-for="tab in tabs"
        :key="tab.id"
        v-bind="local ? { type: 'button', role: 'tab', 'aria-selected': tab.id === current, tabindex: tab.id === current ? 0 : -1 } : { href: '#', 'aria-current': tab.id === current ? 'page' : undefined }"
        data-tab
        :data-on="tab.id === current ? '' : undefined"
        class="flex h-10 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-sm font-medium whitespace-nowrap transition-colors first:-ms-2 hover:text-[var(--c-text)] focus-visible:-outline-offset-2 data-on:text-[var(--c-text)]"
        :class="tab.quiet ? 'text-[var(--c-text-muted)]' : 'text-[var(--c-text-secondary)]'"
        @click.prevent="current = tab.id"
      >
        {{ tab.label }}
        <span v-if="tab.quiet" class="sr-only">{{ l('no data yet', 'هنوز داده‌ای ندارد') }}</span>
        <span v-if="tab.count" class="tabular rounded-full bg-[var(--c-surface-sunken)] px-1.5 text-2xs text-[var(--c-text-secondary)]">{{ tab.count }}</span>
      </component>
      <!-- One pixel wide and stretched, so that moving it is a transform alone and lays nothing out again. -->
      <span
        class="absolute bottom-0 left-0 h-0.5 w-px origin-left bg-[var(--c-accent)]"
        :class="bar.moved ? 'motion-safe:transition-transform motion-safe:duration-(--duration-dialog) motion-safe:ease-out' : ''"
        :style="{ transform: `translateX(${bar.left + 8}px) scaleX(${Math.max(0, bar.width - 16)})` }"
        aria-hidden="true"
      />
    </div>
  </component>
</template>
