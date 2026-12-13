<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * Proposal 2: the one way to move between the parts of a page.
 *
 * Each tab is a link, because each has an address: it opens in a new browser tab, Back returns to it, and a colleague
 * can be sent to it. One underline moves to the chosen tab (200 ms, at once with reduced motion). A row longer than its
 * place scrolls, with the chosen tab in view. SegmentedControl stays for another thing: the same data seen another way.
 */
/** `tall`: beside a name, as high as the header, so that both stand on one line. */
const props = defineProps<{ tabs: Array<{ id: string; label: string; count?: string }>; label: string; tall?: boolean }>()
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
  const at = row.value?.querySelector<HTMLElement>('[aria-current=page]')
  if (!at || !row.value) return
  edges()
  bar.value = { left: at.offsetLeft, width: at.offsetWidth, moved }
  if (moved) at.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
const observer = new ResizeObserver(() => measure(false))
onMounted(() => {
  measure(false)
  if (row.value) observer.observe(row.value)
})
onBeforeUnmount(() => observer.disconnect())
watch(current, () => measure(true))
watch(() => props.tabs, () => measure(false))
</script>

<template>
  <nav :aria-label="label" class="min-w-0">
    <div ref="row" class="scroll-fade relative flex gap-1" :style="fade" @scroll.passive="edges">
      <a
        v-for="tab in tabs"
        :key="tab.id"
        href="#"
        :aria-current="tab.id === current ? 'page' : undefined"
        :class="tall ? 'h-14' : 'h-10'"
        class="flex shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-sm font-medium whitespace-nowrap text-[var(--c-text-secondary)] transition-colors first:-ms-2 hover:text-[var(--c-text)] focus-visible:-outline-offset-2 aria-[current=page]:text-[var(--c-text)]"
        @click.prevent="current = tab.id"
      >
        {{ tab.label }}
        <span v-if="tab.count" class="tabular rounded-full bg-[var(--c-surface-sunken)] px-1.5 text-2xs text-[var(--c-text-secondary)]">{{ tab.count }}</span>
      </a>
      <span
        class="absolute bottom-0 left-0 h-0.5 rounded-full bg-[var(--c-accent)]"
        :class="bar.moved ? 'motion-safe:transition-[transform,width] motion-safe:duration-(--duration-dialog) motion-safe:ease-out' : ''"
        :style="{ width: `${Math.max(0, bar.width - 16)}px`, transform: `translateX(${bar.left + 8}px)` }"
        aria-hidden="true"
      />
    </div>
  </nav>
</template>
