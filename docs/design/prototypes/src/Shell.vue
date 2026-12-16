<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import BrandMark from '@/design-system/BrandMark.vue'
import { faults, proposals, releases, settled, small, type Proposal } from './proposals'
import Icon from './parts/Icon.vue'

/**
 * The approved design: each proposal as a working picture, today and as approved, in both languages, themes and sizes, with
 * its reasons under it. The picture is `stage.html` in a frame, so what is shown is the prototype itself and not an image.
 */
const ids = ['start', ...proposals.map((p) => p.id), 'faults']
const at = ref(ids.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'start')
const proposal = computed(() => proposals.find((p) => p.id === at.value))
async function go(id: string) {
  at.value = id
  location.hash = id
  await nextTick()
  scrollTo({ top: 0 })
}
const onHash = () => {
  const id = location.hash.slice(1)
  if (ids.includes(id)) at.value = id
}

// What the picture shows.
const look = reactive({ lang: 'en', theme: 'light', width: 1440, state: 'ready', motion: 'full', compare: false, actual: false, full: false })
const versions = [{ v: 'today', label: 'Today' }, { v: 'a', label: 'As approved' }]
const chosen = reactive<Record<string, { v: string; page: number }>>(Object.fromEntries(proposals.map((p) => [p.id, { v: 'a', page: 0 }])))
const now = computed(() => chosen[at.value]!)
/** A page drawn when the proposals were put together has no picture of today. */
const alone = computed(() => !!proposal.value?.pages[now.value.page]!.alone)
const compare = computed(() => look.compare && !alone.value)
const address = (p: Proposal, v: string) => {
  const page = p.pages[chosen[p.id]!.page]!
  const state = p.states ? look.state : 'ready'
  return `#${new URLSearchParams({ view: page.view, v, lang: look.lang, theme: look.theme, state, motion: look.motion, page: page.page ?? '' })}`
}
const shown = computed(() => {
  const p = proposal.value
  if (!p) return []
  return compare.value ? [{ key: 'left', v: 'today' }, { key: 'right', v: 'a' }] : [{ key: 'left', v: alone.value ? 'a' : now.value.v }]
})

// The frames. Their address changes by `replace`, so Back leaves the review page and does not step through pictures.
const frames: Record<string, HTMLIFrameElement | null> = {}
const loaded: Record<string, boolean> = {}
const told = reactive<Record<string, { top: number | null; height: number }>>({})
function send(key: string) {
  const item = shown.value.find((x) => x.key === key)
  const frame = frames[key]
  if (item && frame?.contentWindow && loaded[key]) frame.contentWindow.location.replace(`stage.html${address(proposal.value!, item.v)}`)
}
const onLoad = (key: string) => {
  if (loaded[key]) return
  loaded[key] = true
  send(key)
}
function keep(key: string, el: unknown) {
  if (frames[key] === el) return
  frames[key] = el as HTMLIFrameElement | null
  if (!el) loaded[key] = false
}
watch(() => shown.value.map((x) => x.key + address(proposal.value!, x.v)).join(), () => shown.value.forEach((x) => send(x.key)))
const onMessage = (event: MessageEvent) => {
  if (!event.data?.stage) return
  const key = Object.keys(frames).find((k) => frames[k]?.contentWindow === event.source)
  if (key) told[key] = { top: event.data.top, height: event.data.height }
}

// Fitting a 1440 px page into the room there is.
const room = ref<HTMLElement | null>(null)
const size = reactive({ w: 900, h: 620 })
const measure = () => {
  if (!room.value) return
  size.w = room.value.clientWidth
  size.h = look.full ? innerHeight - 64 : Math.max(420, Math.min(innerHeight - 190, 860))
}
const observer = new ResizeObserver(measure)
const side = computed(() => compare.value && size.w >= 900)
const each = computed(() => (side.value ? (size.w - 16) / 2 : size.w))
/** The frame's own edge takes a pixel on each side. Without it the picture is 2 px too wide, and Windows draws two scrollbars for them. */
const edge = computed(() => (look.full ? 0 : 2))
const scale = computed(() => (look.actual ? 1 : Math.min(1, (each.value - edge.value) / look.width)))
/** How high this browser draws a sideways scrollbar: 0 where it floats over the page. */
const bar = (() => {
  const box = document.createElement('div')
  box.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:100px;overflow:scroll'
  document.body.append(box)
  const high = box.offsetHeight - box.clientHeight
  box.remove()
  return high
})()
const tall = computed(() => (compare.value && !side.value ? size.h / 2 : size.h))
/** The height of the picture inside its frame, above the scrollbar where "Actual size" needs one. */
const inside = computed(() => tall.value - edge.value - (look.actual && look.width > each.value - edge.value ? bar : 0))

let timer = 0
function replay() {
  clearTimeout(timer)
  look.state = 'loading'
  timer = window.setTimeout(() => (look.state = 'ready'), 1400)
}

/** Its number, or the name it has as a fault. */
const called = (p: Proposal) => p.code ?? String(p.number)

const dark = matchMedia('(prefers-color-scheme: dark)')
const theme = () => (document.documentElement.dataset['theme'] = dark.matches ? 'dark' : 'light')
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && look.full && (look.full = false)
onMounted(() => {
  theme()
  dark.addEventListener('change', theme)
  addEventListener('hashchange', onHash)
  addEventListener('message', onMessage)
  addEventListener('resize', measure)
  addEventListener('keydown', onKey)
})
onBeforeUnmount(() => observer.disconnect())
watch(room, (el, was) => {
  if (was) observer.unobserve(was)
  if (el) observer.observe(el)
  measure()
})
watch(() => look.full, () => nextTick(measure))
watch(at, () => (look.state = 'ready'))

const pick = 'inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] aria-pressed:bg-[var(--c-accent-subtle)] aria-pressed:text-[var(--c-accent)]'
const set = 'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-0.5'
const grade = { High: 'text-[var(--c-danger-text)] bg-[var(--c-danger-subtle)]', Medium: 'text-[var(--c-warning-text)] bg-[var(--c-warning-subtle)]', Low: 'text-[var(--c-text-secondary)] bg-[var(--c-surface-sunken)]' }
</script>

<template>
  <div class="min-h-dvh bg-[var(--c-canvas)] text-[var(--c-text)]" :class="look.full ? '' : 'lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]'">
    <aside v-if="!look.full" class="border-b bg-[var(--c-surface)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-e lg:border-b-0">
      <div class="flex h-14 items-center gap-2.5 border-b px-4"><BrandMark :size="26" /><span class="leading-tight"><span class="block text-sm font-semibold">Quadrasense</span><span class="block text-xs text-[var(--c-text-secondary)]">Approved design, December 2026</span></span></div>
      <label class="flex items-center gap-2 p-3 lg:hidden"><span class="text-sm font-medium">Show</span><select class="control flex-1" :value="at" @change="go(($event.target as HTMLSelectElement).value)"><option value="start">Start here</option><option v-for="p in proposals" :key="p.id" :value="p.id">{{ called(p) }}. {{ p.title }}</option><option value="faults">Corrections</option></select></label>
      <nav aria-label="Approved" class="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3 lg:flex">
        <a v-for="item in [{ id: 'start', mark: '', title: 'Start here' }, ...proposals.map((p) => ({ id: p.id, mark: called(p), title: p.title })), { id: 'faults', mark: '', title: 'Corrections' }]" :key="item.id" :href="`#${item.id}`" :aria-current="at === item.id ? 'page' : undefined" class="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] aria-[current=page]:bg-[var(--c-surface-sunken)] aria-[current=page]:text-[var(--c-text)]" @click.prevent="go(item.id)">
          <span class="tabular w-6 text-end text-xs text-[var(--c-text-muted)]">{{ item.mark }}</span><span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
        </a>
      </nav>
      <p class="hidden border-t p-4 text-xs text-[var(--c-text-secondary)] lg:block">These are pictures, not the product. Every figure and name in them is made up.</p>
    </aside>

    <main class="min-w-0">
      <!-- ============ Start ============ -->
      <div v-if="at === 'start'" class="mx-auto flex max-w-5xl flex-col gap-5 px-5 py-8">
        <header>
          <h1 class="text-2xl font-semibold tracking-tight text-balance">Approved on December 14, 2026</h1>
          <p class="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">Version A of every proposal, the eSIM trend and all corrections. Each one is a working picture: compare it with today, in both languages and themes, and use it. Codex builds them in the order below.</p>
        </header>
        <section class="overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">What was approved</h2>
          <ul class="divide-y">
            <li v-for="p in proposals" :key="p.id" class="flex items-center gap-x-4 px-4 py-2.5">
              <span class="tabular w-7 text-end text-sm text-[var(--c-text-muted)]">{{ called(p) }}</span>
              <span class="min-w-0 flex-1"><a :href="`#${p.id}`" class="inline-flex min-h-6 items-center text-sm font-medium text-[var(--c-accent)] hover:underline" @click.prevent="go(p.id)">{{ p.title }}</a><span class="block text-xs text-pretty text-[var(--c-text-secondary)]">{{ p.approved }}</span></span>
              <span class="tabular w-32 shrink-0 text-end text-xs text-[var(--c-text-secondary)]">{{ p.built }}</span>
            </li>
            <li class="flex items-center gap-x-4 px-4 py-2.5"><span class="w-7" /><span class="min-w-0 flex-1"><a href="#faults" class="inline-flex min-h-6 items-center text-sm font-medium text-[var(--c-accent)] hover:underline" @click.prevent="go('faults')">Corrections</a><span class="block text-xs text-[var(--c-text-secondary)]">{{ faults.length }} faults and {{ small.length }} smaller ones.</span></span><span class="w-32 shrink-0 text-end text-xs text-[var(--c-text-secondary)]">W1b to W7</span></li>
          </ul>
        </section>
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">The order it is built in</h2>
          <ol class="divide-y"><li v-for="(r, i) in releases" :key="r.what" class="grid gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm sm:grid-cols-[6rem_9rem_1fr]"><span class="font-medium">Release {{ i + 1 }}</span><span class="tabular text-[var(--c-text-secondary)]">{{ r.packages }}</span><span class="text-pretty">{{ r.what }}</span></li></ol>
        </section>
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">Settled when the proposals were put together</h2>
          <p class="px-4 pt-3 text-sm text-pretty text-[var(--c-text-secondary)]">Each proposal was drawn by itself, and in these places two of them answered one question differently. The pictures follow the answer given here.</p>
          <ul class="divide-y"><li v-for="s in settled" :key="s.title" class="px-4 py-2.5 text-sm"><h3 class="font-medium">{{ s.title }}</h3><p class="mt-0.5 text-pretty text-[var(--c-text-secondary)]">{{ s.text }}</p></li></ul>
        </section>
      </div>

      <!-- ============ Corrections ============ -->
      <div v-else-if="at === 'faults'" class="mx-auto max-w-4xl px-5 py-8">
        <h1 class="text-xl font-semibold tracking-tight">Corrections</h1>
        <p class="mt-1 max-w-2xl text-sm text-pretty text-[var(--c-text-secondary)]">The audit found these on the way, and all of them are approved. Two more are corrected since December 14: the planning chart that multiplied its figures, and the Delivery list that named one day several times.</p>
        <ul class="mt-5 divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><li v-for="f in faults" :key="f.title" class="grid gap-x-5 gap-y-1 px-5 py-4 sm:grid-cols-[5rem_1fr]"><span><span class="inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium" :class="grade[f.grade]">{{ f.grade }}</span></span><div><h2 class="text-sm font-semibold">{{ f.title }} <span class="tabular font-normal text-[var(--c-text-muted)]">{{ f.built }}</span></h2><p class="mt-1 text-sm text-pretty text-[var(--c-text-secondary)]">{{ f.text }}</p><p class="mt-1.5 text-sm"><span class="font-medium">Correction:</span> {{ f.fix }}</p></div></li></ul>
        <h2 class="mt-8 text-base font-semibold">Smaller corrections</h2>
        <ul class="mt-3 divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><li v-for="c in small" :key="c.title" class="px-5 py-3 text-sm"><p class="text-pretty text-[var(--c-text-secondary)]">{{ c.title }} <span class="tabular text-[var(--c-text-muted)]">{{ c.built }}</span></p><p class="mt-1"><span class="font-medium">Correction:</span> {{ c.fix }}</p></li></ul>
      </div>

      <!-- ============ One proposal ============ -->
      <div v-else-if="proposal" :class="look.full ? '' : 'px-5 py-5'">
        <header v-if="!look.full" class="flex flex-wrap items-baseline gap-x-3"><h1 class="text-xl font-semibold tracking-tight">{{ called(proposal) }}. {{ proposal.title }}</h1><p class="text-sm text-[var(--c-text-secondary)]">{{ proposal.summary }} Built in {{ proposal.built }}.</p></header>

        <div class="flex items-center gap-2" :class="look.full ? 'h-16 overflow-x-auto border-b bg-[var(--c-surface)] px-4' : 'mt-4 flex-wrap'">
          <div v-if="!alone" role="group" aria-label="Version" :class="set"><button v-for="x in versions" :key="x.v" type="button" :class="pick" :aria-pressed="!look.compare && now.v === x.v" @click="((look.compare = false), (now.v = x.v))">{{ x.label }}</button></div>
          <div v-if="!look.full && !alone" :class="set"><button type="button" :class="pick" :aria-pressed="look.compare" @click="look.compare = !look.compare">Side by side</button></div>
          <div v-if="proposal.pages.length > 1" role="group" aria-label="Page" :class="set"><button v-for="(x, i) in proposal.pages" :key="x.label" type="button" :class="pick" :aria-pressed="now.page === i" @click="now.page = i">{{ x.label }}</button></div>
        </div>
        <div v-if="!look.full" class="mt-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Language" :class="set"><button v-for="[v, name] in [['en', 'English'], ['fa', 'فارسی']]" :key="v" type="button" :class="pick" :lang="v" :aria-pressed="look.lang === v" @click="look.lang = v!">{{ name }}</button></div>
          <div role="group" aria-label="Theme" :class="set"><button v-for="[v, name] in [['light', 'Light'], ['dark', 'Dark']]" :key="v" type="button" :class="pick" :aria-pressed="look.theme === v" @click="look.theme = v!">{{ name }}</button></div>
          <div role="group" aria-label="Window width" :class="set"><button v-for="w in [1280, 1440, 1920]" :key="w" type="button" class="tabular" :class="pick" :aria-pressed="look.width === w" @click="look.width = w">{{ w }}</button></div>
          <div v-if="proposal.states" role="group" aria-label="State" :class="set"><button v-for="[v, name] in [['ready', 'Ready'], ['loading', 'Loading'], ['empty', 'Empty'], ['error', 'Error']]" :key="v" type="button" :class="pick" :aria-pressed="look.state === v" @click="look.state = v!">{{ name }}</button></div>
          <div :class="set"><button v-if="proposal.replay" type="button" :class="pick" @click="replay"><Icon name="refresh" :size="14" />Replay loading</button><button type="button" :class="pick" :aria-pressed="look.motion === 'reduced'" @click="look.motion = look.motion === 'reduced' ? 'full' : 'reduced'">Reduced motion</button></div>
          <div :class="set"><button type="button" :class="pick" :aria-pressed="look.actual" @click="look.actual = !look.actual">Actual size</button><button type="button" :class="pick" @click="((look.full = true), (look.compare = false))">Fill the window</button></div>
        </div>

        <div ref="room" class="flex gap-4" :class="[look.full ? '' : 'mt-3', side ? '' : 'flex-col']">
          <figure v-for="item in shown" :key="item.key" class="min-w-0" :style="{ width: `${Math.min(each, look.width * scale + edge)}px` }">
            <figcaption v-if="!look.full" class="mb-1.5 flex min-h-5 flex-wrap items-baseline gap-x-2 text-xs text-[var(--c-text-secondary)]"><span class="font-medium text-[var(--c-text)]">{{ item.v === 'today' ? 'Today' : 'As approved' }}</span><span v-if="!compare" class="text-pretty">{{ item.v === 'today' ? 'The page as it was when the choice was made, with made-up data.' : proposal.approved }}</span><span v-if="!proposal.sheet && told[item.key]?.top" class="tabular ms-auto">The work starts {{ told[item.key]!.top }} px down. The page is {{ told[item.key]!.height.toLocaleString('en-US') }} px long.</span></figcaption>
            <div class="bg-[var(--c-surface)]" :class="[look.actual ? 'overflow-x-auto overflow-y-hidden' : 'overflow-hidden', look.full ? '' : 'rounded-[var(--radius-lg)] border']" :style="{ height: `${tall}px` }">
              <div class="overflow-hidden" :style="{ width: `${look.width * scale}px`, height: `${inside}px` }">
                <iframe :ref="(el) => keep(item.key, el)" src="stage.html" :title="`${proposal.title}: ${item.v === 'today' ? 'today' : 'as approved'}`" class="block origin-top-left border-0" :style="{ width: `${look.width}px`, height: `${inside / scale}px`, transform: scale === 1 ? undefined : `scale(${scale})` }" @load="onLoad(item.key)" />
              </div>
            </div>
          </figure>
        </div>
        <button v-if="look.full" type="button" class="fixed end-4 top-4 z-50 inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 text-sm font-medium shadow-[var(--shadow-md)]" @click="look.full = false"><Icon name="close" :size="14" />Back to the list</button>

        <p v-if="!look.full" class="mt-5 max-w-4xl text-sm text-pretty"><span class="font-semibold">Why:</span> {{ proposal.why }}</p>
        <div v-if="!look.full" class="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-[1fr_1fr_0.8fr]">
          <section v-for="[title, lines] in ([['Today', proposal.problem], ['What changes', proposal.change], ['What is lost', proposal.lost]] as Array<[string, string[]]>)" :key="title"><h2 class="text-sm font-semibold">{{ title }}</h2><ul class="mt-1.5 flex flex-col gap-1.5 text-sm text-pretty text-[var(--c-text-secondary)]"><li v-for="x in lines" :key="x" class="flex gap-2"><span class="mt-2 size-1 shrink-0 rounded-full bg-[var(--c-text-muted)]" /><span>{{ x }}</span></li></ul><p v-if="title === 'What is lost'" class="mt-4 text-sm text-[var(--c-text-secondary)]"><span class="font-semibold text-[var(--c-text)]">Where:</span> {{ proposal.where }}</p></section>
        </div>
        <p v-if="!look.full" class="mt-6 border-t pt-3 text-end"><button type="button" class="inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-medium text-[var(--c-accent)] hover:underline" @click="go(ids[ids.indexOf(at) + 1]!)">Next: {{ proposals[proposals.indexOf(proposal) + 1]?.title ?? 'Corrections' }}<Icon name="next" :size="14" /></button></p>
      </div>
    </main>
  </div>
</template>
