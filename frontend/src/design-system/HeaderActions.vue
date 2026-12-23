<script setup lang="ts">
import { Comment, Fragment, onBeforeUnmount, onMounted, onUpdated, ref, useSlots, type VNode } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionMenu from '@/features/dashboard/components/ActionMenu.vue'

const { t } = useI18n()
const slots = useSlots()
const row = ref<HTMLElement>()
const visible = ref(Infinity)
const naturalWidth = ref<number>()
const hasMore = ref(false)

function children(nodes: VNode[]): VNode[] {
  return nodes.flatMap(node => {
    if (node.type === Comment) return []
    if (node.type === Fragment && Array.isArray(node.children)) return children(node.children as VNode[])
    return [node]
  })
}

// Split in source order so the visual and keyboard orders agree after resize.
// Measure the real actions, including any moved into the menu. Keeping the original
// preferred width lets them come back on resize without shifting the title twice.
function measure() {
  const box = row.value
  const trigger = box?.querySelector<HTMLElement>('[data-header-more]')
  if (!box || !box.clientWidth || !trigger) return
  const gap = parseFloat(getComputedStyle(box).columnGap) || 0
  const items = [...box.querySelectorAll<HTMLElement>('[data-header-item]')]
    .sort((a, b) => Number(a.dataset.headerItem) - Number(b.dataset.headerItem))
  // Their widths as laid out, not as drawn. The menu they can move into is drawn 3% smaller while it appears, so a button
  // that fitted in there and not out here went back and forth without end, and the whole page stopped.
  const widths = items.map(el => el.offsetWidth)
  let width = widths.reduce((total, w) => total + w, 0) + Math.max(0, widths.length - 1) * gap
  naturalWidth.value = Math.ceil(width)
  let count = items.length
  if (width > box.clientWidth + 0.5) {
    width += trigger.offsetWidth + gap
    while (count && width > box.clientWidth + 0.5) width -= widths[--count]! + gap
  }
  visible.value = count
  hasMore.value = count < items.length
}

const sizes = new ResizeObserver(measure)
function observe() {
  sizes.disconnect()
  if (!row.value) return
  sizes.observe(row.value)
  for (const element of row.value.querySelectorAll('[data-header-item]')) sizes.observe(element)
  measure()
}
onMounted(observe)
onUpdated(observe)
onBeforeUnmount(() => sizes.disconnect())
</script>

<template>
  <div
    ref="row" data-header-actions class="relative flex min-w-[2rem] shrink items-center justify-end gap-[0.5rem]"
    :style="{ inlineSize: naturalWidth === undefined ? undefined : naturalWidth + 'px' }"
  >
    <!-- Read the slot once per render. Both groups must use the same commands when a page changes mode. -->
    <template v-for="items in [children(slots.default?.() ?? [])]" :key="0">
      <div v-for="(node, index) in items.slice(0, visible)" :key="index"
        :data-header-item="index" class="flex w-max shrink-0 items-center">
        <component :is="node" />
      </div>
      <div
        data-header-more class="shrink-0" :inert="!hasMore"
        :class="{ 'invisible absolute end-0': !hasMore }"
      >
        <ActionMenu :label="t('shell.moreActions')" :items="[]">
          <template #content>
            <div class="flex flex-col items-start gap-1 px-2 py-1">
              <div v-for="(node, index) in items.slice(visible)" :key="index + visible"
                :data-header-item="index + visible" class="flex w-max shrink-0 items-center">
                <component :is="node" />
              </div>
            </div>
          </template>
        </ActionMenu>
      </div>
    </template>
  </div>
</template>
