<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

export interface Tab<T extends string = string> {
  id: T
  label: string
  count?: number
  quiet?: boolean
  to?: RouteLocationRaw
}

export function tabId(panelId: string, index: number) {
  return `${panelId}-tab-${index}`
}
</script>

<script setup lang="ts" generic="T extends string">
import { inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { routerKey } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { formatFull } from '@/lib/format'

const props = defineProps<{
  label: string
  tabs: readonly Tab<T>[]
  local?: boolean
  panelId?: string
  modelValue: T
}>()
const emit = defineEmits<{ 'update:modelValue': [id: T] }>()
const { t } = useI18n()
const router = inject(routerKey, null)
const row = ref<HTMLElement>()
const fade = ref<Record<string, string>>({})
const line = ref('')
const moving = ref(false)

function edges() {
  const box = row.value
  if (!box) return
  const past = Math.abs(box.scrollLeft)
  fade.value = {
    '--fade-start': past > 1 ? '2rem' : '0px',
    '--fade-end': box.scrollWidth - box.clientWidth - past > 1 ? '2rem' : '0px',
  }
}

function measure(animate: boolean) {
  const box = row.value
  const tab = box?.querySelector<HTMLElement>('[data-current]')
  if (!box || !tab) return
  const rtl = getComputedStyle(box).direction === 'rtl'
  const offset = rtl ? tab.offsetLeft + tab.offsetWidth - box.clientWidth - 8 : tab.offsetLeft + 8
  const transform = `translateX(${offset}px) scaleX(${Math.max(0, tab.offsetWidth - 16)})`
  if (line.value !== transform) {
    moving.value = animate && !!line.value
    line.value = transform
  }
  // Scroll only the strip. A history restoration may already be placing the page.
  const item = tab.getBoundingClientRect()
  const frame = box.getBoundingClientRect()
  if (item.x < frame.x) box.scrollLeft += item.x - frame.x
  else if (item.right > frame.right) box.scrollLeft += item.right - frame.right
  edges()
}

const sizes = new ResizeObserver(() => measure(false))
function observe() {
  sizes.disconnect()
  if (!row.value) return
  sizes.observe(row.value)
  for (const tab of row.value.querySelectorAll('[data-tab]')) sizes.observe(tab)
  measure(false)
}
onMounted(observe)
onBeforeUnmount(() => sizes.disconnect())
watch(() => props.modelValue, () => measure(true), { flush: 'post' })
watch(() => props.tabs, observe, { flush: 'post' })

function activate(event: MouseEvent, tab: Tab<T>) {
  if (props.local) {
    emit('update:modelValue', tab.id)
    return
  }
  if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (!router || !tab.to) return
  event.preventDefault()
  void router.push(tab.to)
}

async function key(event: KeyboardEvent, index: number) {
  if (!props.local || event.altKey || event.ctrlKey || event.metaKey) return
  const count = props.tabs.length
  const step = row.value?.closest('[dir]')?.getAttribute('dir') === 'rtl' ? -1 : 1
  const offsets: Record<string, number> = {
    ArrowRight: index + step, ArrowLeft: index - step, ArrowDown: index + 1, ArrowUp: index - 1,
    Home: 0, End: count - 1,
  }
  const position = offsets[event.key]
  if (position === undefined) return
  event.preventDefault()
  const next = (position + count) % count
  emit('update:modelValue', props.tabs[next]!.id)
  await nextTick()
  row.value?.querySelectorAll<HTMLElement>('[data-tab]')[next]?.focus()
}
</script>

<template>
  <component :is="local ? 'div' : 'nav'" data-tabs class="min-w-0" :aria-label="local ? undefined : label">
    <div
      ref="row" class="tab-strip relative flex gap-[0.25rem]" :style="fade"
      :role="local ? 'tablist' : undefined" :aria-label="local ? label : undefined"
      @scroll.passive="edges"
    >
      <component
        :is="local ? 'button' : 'a'" v-for="(tab, index) in tabs" :key="tab.id"
        data-tab :data-current="tab.id === modelValue ? '' : undefined"
        v-bind="local ? {
          id: panelId && tabId(panelId, index), role: 'tab', type: 'button',
          'aria-selected': tab.id === modelValue, 'aria-controls': tab.id === modelValue ? panelId : undefined,
          tabindex: tab.id === modelValue ? 0 : -1,
        } : {
          href: tab.to && router?.resolve(tab.to).href,
          'aria-current': tab.id === modelValue ? 'page' : undefined,
        }"
        class="flex h-[2.5rem] shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-[0.5rem] text-base font-medium whitespace-nowrap hover:text-[var(--c-text)] focus-visible:-outline-offset-2 data-current:text-[var(--c-text)]"
        :class="tab.quiet ? 'text-[var(--c-text-muted)]' : 'text-[var(--c-text-secondary)]'"
        @click="activate($event, tab)" @keydown="key($event, index)"
      >
        {{ tab.label }}
        <span v-if="tab.quiet" class="sr-only">{{ t('shell.noDataYet') }}</span>
        <span v-if="tab.count" class="tabular rounded-full bg-[var(--c-surface-sunken)] px-1.5 text-2xs text-[var(--c-text-secondary)]">
          {{ formatFull(tab.count) }}
        </span>
      </component>
      <span
        v-if="line" aria-hidden="true"
        class="pointer-events-none absolute start-0 bottom-0 h-[2px] w-px bg-[var(--c-accent)]"
        :class="{ 'motion-safe:transition-transform motion-safe:duration-(--duration-dialog) motion-safe:ease-out': moving }"
        :style="{ transform: line }"
      />
    </div>
  </component>
</template>

<style scoped>
.tab-strip {
  overflow-x: auto;
  scrollbar-width: none;
  mask-image: linear-gradient(var(--tab-angle, 90deg), transparent, black var(--fade-start), black calc(100% - var(--fade-end)), transparent);
}
.tab-strip:dir(rtl) { --tab-angle: 270deg; }
.tab-strip > span { transform-origin: 0 50%; }
.tab-strip:dir(rtl) > span { transform-origin: 100% 50%; }
</style>
