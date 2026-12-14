<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import HelpPanel from './parts/HelpPanel.vue'
import { openArticle } from './articles'
import { readAddress, stage } from './useStage'

/** One proposal at one size, in one language and theme, as the review page asks through the address. */
const views: Record<string, Component> = {
  header: defineAsyncComponent(() => import('./views/HeaderView.vue')),
  filters: defineAsyncComponent(() => import('./views/FiltersView.vue')),
  dates: defineAsyncComponent(() => import('./views/DatesView.vue')),
  help: defineAsyncComponent(() => import('./views/HelpView.vue')),
  devices: defineAsyncComponent(() => import('./views/DevicesView.vue')),
  dashboard: defineAsyncComponent(() => import('./views/DashboardView.vue')),
  list: defineAsyncComponent(() => import('./views/RiskListView.vue')),
  parts: defineAsyncComponent(() => import('./views/PartsView.vue')),
  trend: defineAsyncComponent(() => import('./views/TrendView.vue')),
}
readAddress()
const key = computed(() => JSON.stringify([stage.view, stage.v, stage.lang, stage.state, stage.page]))
const root = ref<HTMLElement | null>(null)

/** Told to the review page, so "how far down the work begins" is measured on what is shown, not claimed. */
async function report() {
  await nextTick()
  const first = document.querySelector('[data-first]')
  // Where the content ends, which is above the foot of a window taller than the page.
  const last = document.querySelector('main > :last-child')
  parent?.postMessage(
    {
      stage: true,
      key: key.value,
      top: first ? Math.round(first.getBoundingClientRect().top + scrollY) : null,
      height: last ? Math.round(last.getBoundingClientRect().bottom + scrollY) : 0,
      over: document.documentElement.scrollWidth - innerWidth,
    },
    '*',
  )
}
const observer = new ResizeObserver(report)
/** A view arrives after the page is measured, and one that fits the window changes no size when it does. */
let waiting = 0
const changes = new MutationObserver(() => {
  cancelAnimationFrame(waiting)
  waiting = requestAnimationFrame(report)
})
const onHash = () => {
  openArticle.value = null
  readAddress()
}
onMounted(() => {
  addEventListener('hashchange', onHash)
  if (!root.value) return
  observer.observe(root.value)
  changes.observe(root.value, { childList: true, subtree: true })
})
onBeforeUnmount(() => {
  removeEventListener('hashchange', onHash)
  observer.disconnect()
  changes.disconnect()
})
watch(key, () => {
  scrollTo(0, 0)
  report()
})
</script>

<template>
  <div ref="root" class="min-h-dvh bg-[var(--c-canvas)]">
    <component :is="views[stage.view]" v-if="views[stage.view]" :key="key" />
    <HelpPanel />
  </div>
</template>
