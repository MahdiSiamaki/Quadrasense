<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import BrandMark from '@/design-system/BrandMark.vue'
import { faults, proposals, small, type Proposal } from './proposals'
import Icon from './parts/Icon.vue'

/**
 * The review page: each proposal as a working picture, today and proposed, in both languages, themes and sizes, with its
 * reasons under it. The picture is `stage.html` in a frame, so what is shown is the prototype itself and not an image.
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
const chosen = reactive<Record<string, { v: string; page: number }>>(Object.fromEntries(proposals.map((p) => [p.id, { v: p.versions.find((x) => x.recommended)?.v ?? 'a', page: 0 }])))
const now = computed(() => chosen[at.value]!)
const version = computed(() => proposal.value?.versions.find((x) => x.v === now.value.v))
const other = computed(() => (now.value.v === 'today' ? proposal.value!.versions.find((x) => x.recommended)!.v : now.value.v))
const address = (p: Proposal, v: string) => {
  const page = p.pages[chosen[p.id]!.page]!
  const state = p.states ? look.state : 'ready'
  return `#${new URLSearchParams({ view: page.view, v, lang: look.lang, theme: look.theme, state, motion: look.motion, page: page.page ?? '' })}`
}
const shown = computed(() => {
  const p = proposal.value
  if (!p) return []
  return look.compare ? [{ key: 'left', v: 'today' }, { key: 'right', v: other.value }] : [{ key: 'left', v: now.value.v }]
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
const side = computed(() => look.compare && size.w >= 900)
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
const tall = computed(() => (look.compare && !side.value ? size.h / 2 : size.h))
/** The height of the picture inside its frame, above the scrollbar where "Actual size" needs one. */
const inside = computed(() => tall.value - edge.value - (look.actual && look.width > each.value - edge.value ? bar : 0))

let timer = 0
function replay() {
  clearTimeout(timer)
  look.state = 'loading'
  timer = window.setTimeout(() => (look.state = 'ready'), 1400)
}

// The answer: kept in this browser, written out as one line to send back.
const answers = reactive<Record<string, string>>({})
/** Answers to a proposal's own question: the recommended one until another is chosen. */
const extra = reactive<Record<string, string>>(Object.fromEntries(proposals.filter((p) => p.question).map((p) => [p.id, p.question!.options[0]!])))
try {
  const kept = JSON.parse(localStorage.getItem('quadrasense-design-review') ?? '{}')
  Object.assign(answers, kept.answers)
  Object.assign(extra, kept.extra)
} catch {
  /* A page that may not keep anything still works. */
}
watch([answers, extra], () => {
  try {
    localStorage.setItem('quadrasense-design-review', JSON.stringify({ answers, extra }))
  } catch {
    /* As above. */
  }
})
/** Its number, or the name it has as a fault. */
const called = (p: Proposal) => p.code ?? String(p.number)
const letters = (p: Proposal) => p.versions.filter((x) => x.v !== 'today')
const reply = computed(() => {
  const parts = proposals.filter((p) => answers[p.id]).map((p) => {
    const a = answers[p.id]!
    const more = p.question && extra[p.id] && a !== 'no' && a !== 'change' ? ` (${p.question.text} ${extra[p.id]!.split(',')[0]})` : ''
    return a === 'no' ? `${called(p)} no` : a === 'change' ? `${called(p)} change it` : `${called(p)}${p.code ? ' ' : ''}${a.toUpperCase()}${more}`
  })
  if (answers['faults']) parts.push(answers['faults'] === 'yes' ? 'correct the faults' : 'leave the faults for now')
  if (answers['small']) parts.push(answers['small'] === 'yes' ? 'make the smaller corrections' : 'leave the smaller corrections for now')
  return parts.length ? `My decisions: ${parts.join(', ')}.` : ''
})
function recommend() {
  for (const p of proposals) {
    answers[p.id] = p.versions.find((x) => x.recommended)!.v
  }
  answers['faults'] = 'yes'
  answers['small'] = 'yes'
}
const copied = ref(false)
const box = ref<HTMLTextAreaElement | null>(null)
async function copy() {
  box.value?.select()
  try {
    await navigator.clipboard.writeText(reply.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1600)
  } catch {
    /* Selected, so Ctrl+C copies it. */
  }
}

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
      <div class="flex h-14 items-center gap-2.5 border-b px-4"><BrandMark :size="26" /><span class="leading-tight"><span class="block text-sm font-semibold">Quadrasense</span><span class="block text-xs text-[var(--c-text-secondary)]">Design review, December 2026</span></span></div>
      <label class="flex items-center gap-2 p-3 lg:hidden"><span class="text-sm font-medium">Show</span><select class="control flex-1" :value="at" @change="go(($event.target as HTMLSelectElement).value)"><option value="start">Start here</option><option v-for="p in proposals" :key="p.id" :value="p.id">{{ called(p) }}. {{ p.title }}</option><option value="faults">Faults to correct</option></select></label>
      <nav aria-label="Proposals" class="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3 lg:flex">
        <a v-for="item in [{ id: 'start', mark: '', title: 'Start here' }, ...proposals.map((p) => ({ id: p.id, mark: called(p), title: p.title })), { id: 'faults', mark: '', title: 'Faults to correct' }]" :key="item.id" :href="`#${item.id}`" :aria-current="at === item.id ? 'page' : undefined" class="flex min-h-9 items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)] aria-[current=page]:bg-[var(--c-surface-sunken)] aria-[current=page]:text-[var(--c-text)]" @click.prevent="go(item.id)">
          <span class="tabular w-6 text-end text-xs text-[var(--c-text-muted)]">{{ item.mark }}</span><span class="min-w-0 flex-1 truncate">{{ item.title }}</span>
          <span v-if="answers[item.id]" class="rounded-full bg-[var(--c-success-subtle)] px-1.5 text-xs font-medium text-[var(--c-success-text)]">{{ answers[item.id] === 'change' ? '…' : answers[item.id]!.toUpperCase() }}</span>
        </a>
      </nav>
      <p class="hidden border-t p-4 text-xs text-[var(--c-text-secondary)] lg:block">Nothing here is built. Every figure and name in the pictures is made up.</p>
    </aside>

    <main class="min-w-0">
      <!-- ============ Start ============ -->
      <div v-if="at === 'start'" class="mx-auto max-w-5xl px-5 py-8">
        <h1 class="text-2xl font-semibold tracking-tight text-balance">{{ proposals.length }} proposals and {{ faults.length }} faults, for your decision</h1>
        <p class="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">Each proposal is a working picture. Compare it with today, in both languages and themes, and use it: the filters filter, the dates open and the help answers. Then choose a version in the list below. Nothing is built before you approve it, and approving one does not approve another.</p>
        <section class="mt-6 overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <header class="flex flex-wrap items-center gap-3 border-b px-4 py-2.5"><h2 class="text-sm font-semibold">Your decisions</h2><button type="button" class="ms-auto h-8 rounded-[var(--radius-md)] border px-3 text-sm font-medium hover:bg-[var(--c-surface-hover)]" @click="recommend">Choose everything recommended</button></header>
          <ul class="divide-y">
            <li v-for="p in proposals" :key="p.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
              <span class="tabular w-6 text-end text-sm text-[var(--c-text-muted)]">{{ called(p) }}</span>
              <span class="min-w-56 flex-1"><a :href="`#${p.id}`" class="inline-flex min-h-6 items-center text-sm font-medium text-[var(--c-accent)] hover:underline" @click.prevent="go(p.id)">{{ p.title }}</a><span class="block text-xs text-[var(--c-text-secondary)]">{{ p.summary }}</span></span>
              <span role="group" :aria-label="`Your decision on ${p.title}`" :class="set"><button v-for="x in [...letters(p), { v: 'change', label: 'Change', recommended: false }, { v: 'no', label: 'No', recommended: false }]" :key="x.v" type="button" :class="pick" :title="x.label" :aria-pressed="answers[p.id] === x.v" @click="answers[p.id] = answers[p.id] === x.v ? '' : x.v">{{ x.v.length === 1 ? x.v.toUpperCase() : x.label }}<span v-if="x.recommended" class="size-1.5 rounded-full bg-[var(--c-accent)]"><span class="sr-only">recommended</span></span></button></span>
              <label v-if="p.question" class="flex w-full flex-wrap items-center gap-2 ps-10 text-xs text-[var(--c-text-secondary)]">{{ p.question.text }}<select v-model="extra[p.id]" class="control h-7! text-xs!"><option v-for="o in p.question.options" :key="o" :value="o">{{ o }}</option></select></label>
            </li>
            <li v-for="[id, name, text] in [['faults', 'Faults to correct', 'Wrong today whatever you decide above: words, their order, contrast, and pages that jump.'], ['small', 'Smaller corrections', 'Seven small things in dialogs, headings, labels and badges.']] as const" :key="id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5"><span class="w-6" /><span class="min-w-56 flex-1"><a href="#faults" class="inline-flex min-h-6 items-center text-sm font-medium text-[var(--c-accent)] hover:underline" @click.prevent="go('faults')">{{ name }}</a><span class="block text-xs text-[var(--c-text-secondary)]">{{ text }}</span></span><span role="group" :aria-label="`Your decision: ${name}`" :class="set"><button v-for="[v, label] in [['yes', 'Correct them'], ['no', 'Not now']]" :key="v" type="button" :class="pick" :aria-pressed="answers[id] === v" @click="answers[id] = answers[id] === v ? '' : v!">{{ label }}<span v-if="v === 'yes'" class="size-1.5 rounded-full bg-[var(--c-accent)]"><span class="sr-only">recommended</span></span></button></span></li>
          </ul>
          <footer class="border-t bg-[var(--c-surface-sunken)] px-4 py-3"><p class="text-xs text-[var(--c-text-secondary)]"><span class="me-1.5 inline-block size-1.5 rounded-full bg-[var(--c-accent)] align-middle" />marks what I recommend. Send this line back to me in the conversation:</p><div class="mt-2 flex gap-2"><textarea ref="box" readonly rows="2" aria-label="Your answer" class="min-w-0 flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--c-control)] bg-[var(--c-surface)] px-3 py-1.5 text-sm" :value="reply || 'Choose above, and your answer is written here.'" /><button type="button" class="h-8 w-20 rounded-[var(--radius-md)] bg-[var(--c-accent)] text-sm font-medium text-[var(--c-accent-text)] disabled:opacity-50" :disabled="!reply" @click="copy">{{ copied ? 'Copied' : 'Copy' }}</button></div></footer>
        </section>
      </div>

      <!-- ============ Faults ============ -->
      <div v-else-if="at === 'faults'" class="mx-auto max-w-4xl px-5 py-8">
        <h1 class="text-xl font-semibold tracking-tight">Faults to correct</h1>
        <p class="mt-1 max-w-2xl text-sm text-pretty text-[var(--c-text-secondary)]">The audit found these on the way. They need no design choice, only your yes, because they change the product. Two are corrected since December 14: the planning chart that multiplied its figures, and the Delivery list that named one day several times.</p>
        <ul class="mt-5 divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><li v-for="f in faults" :key="f.title" class="grid gap-x-5 gap-y-1 px-5 py-4 sm:grid-cols-[5rem_1fr]"><span><span class="inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium" :class="grade[f.grade]">{{ f.grade }}</span></span><div><h2 class="text-sm font-semibold">{{ f.title }}</h2><p class="mt-1 text-sm text-pretty text-[var(--c-text-secondary)]">{{ f.text }}</p><p class="mt-1.5 text-sm"><span class="font-medium">Correction:</span> {{ f.fix }}</p></div></li></ul>
        <h2 class="mt-8 text-base font-semibold">Smaller corrections</h2>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">One yes for all of them.</p>
        <ul class="mt-3 divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><li v-for="c in small" :key="c.title" class="px-5 py-3 text-sm"><p class="text-pretty text-[var(--c-text-secondary)]">{{ c.title }}</p><p class="mt-1"><span class="font-medium">Correction:</span> {{ c.fix }}</p></li></ul>
      </div>

      <!-- ============ One proposal ============ -->
      <div v-else-if="proposal" :class="look.full ? '' : 'px-5 py-5'">
        <header v-if="!look.full" class="flex flex-wrap items-baseline gap-x-3"><h1 class="text-xl font-semibold tracking-tight">{{ called(proposal) }}. {{ proposal.title }}</h1><p class="text-sm text-[var(--c-text-secondary)]">{{ proposal.summary }}</p></header>

        <div class="flex items-center gap-2" :class="look.full ? 'h-16 overflow-x-auto border-b bg-[var(--c-surface)] px-4' : 'mt-4 flex-wrap'">
          <div role="group" aria-label="Version" :class="set"><button v-for="x in proposal.versions" :key="x.v" type="button" :class="pick" :aria-pressed="!look.compare && now.v === x.v" :title="x.note" @click="((look.compare = false), (now.v = x.v))">{{ x.label }}<span v-if="x.recommended" class="size-1.5 rounded-full bg-[var(--c-accent)]"><span class="sr-only">recommended</span></span></button></div>
          <div v-if="!look.full" :class="set"><button type="button" :class="pick" :aria-pressed="look.compare" @click="look.compare = !look.compare">Side by side</button></div>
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
            <figcaption v-if="!look.full" class="mb-1.5 flex min-h-5 flex-wrap items-baseline gap-x-2 text-xs text-[var(--c-text-secondary)]"><span class="font-medium text-[var(--c-text)]">{{ proposal.versions.find((x) => x.v === item.v)?.label }}</span><span v-if="!look.compare" class="text-pretty">{{ version?.note }}</span><span v-if="!proposal.sheet && told[item.key]?.top" class="tabular ms-auto">The work starts {{ told[item.key]!.top }} px down. The page is {{ told[item.key]!.height.toLocaleString('en-US') }} px long.</span></figcaption>
            <div class="bg-[var(--c-surface)]" :class="[look.actual ? 'overflow-x-auto overflow-y-hidden' : 'overflow-hidden', look.full ? '' : 'rounded-[var(--radius-lg)] border']" :style="{ height: `${tall}px` }">
              <div class="overflow-hidden" :style="{ width: `${look.width * scale}px`, height: `${inside}px` }">
                <iframe :ref="(el) => keep(item.key, el)" src="stage.html" :title="`${proposal.title}: ${item.v === 'today' ? 'today' : 'proposed'}`" class="block origin-top-left border-0" :style="{ width: `${look.width}px`, height: `${inside / scale}px`, transform: scale === 1 ? undefined : `scale(${scale})` }" @load="onLoad(item.key)" />
              </div>
            </div>
          </figure>
        </div>
        <button v-if="look.full" type="button" class="fixed end-4 top-4 z-50 inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 text-sm font-medium shadow-[var(--shadow-md)]" @click="look.full = false"><Icon name="close" :size="14" />Back to the review</button>

        <p v-if="!look.full" class="mt-5 max-w-4xl text-sm text-pretty"><span class="font-semibold">Why {{ proposal.versions.find((x) => x.recommended)!.v.toUpperCase() }}:</span> {{ proposal.why }}</p>
        <div v-if="!look.full" class="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-[1fr_1fr_0.8fr]">
          <section v-for="[title, lines] in ([['Today', proposal.problem], ['What changes', proposal.change], ['What you would lose', proposal.lost]] as Array<[string, string[]]>)" :key="title"><h2 class="text-sm font-semibold">{{ title }}</h2><ul class="mt-1.5 flex flex-col gap-1.5 text-sm text-pretty text-[var(--c-text-secondary)]"><li v-for="x in lines" :key="x" class="flex gap-2"><span class="mt-2 size-1 shrink-0 rounded-full bg-[var(--c-text-muted)]" /><span>{{ x }}</span></li></ul><p v-if="title === 'What you would lose'" class="mt-4 text-sm text-[var(--c-text-secondary)]"><span class="font-semibold text-[var(--c-text)]">Where:</span> {{ proposal.where }}</p></section>
        </div>
        <section v-if="!look.full" class="mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-4 py-3">
          <h2 class="text-sm font-semibold">Your decision</h2>
          <span role="group" :aria-label="`Your decision on ${proposal.title}`" :class="set"><button v-for="x in [...letters(proposal), { v: 'change', label: 'Change it', recommended: false }, { v: 'no', label: 'No', recommended: false }]" :key="x.v" type="button" :class="pick" :aria-pressed="answers[proposal.id] === x.v" @click="answers[proposal.id] = answers[proposal.id] === x.v ? '' : x.v">{{ x.label }}<span v-if="x.recommended" class="size-1.5 rounded-full bg-[var(--c-accent)]"><span class="sr-only">recommended</span></span></button></span>
          <label v-if="proposal.question" class="flex flex-wrap items-center gap-2 text-sm text-[var(--c-text-secondary)]">{{ proposal.question.text }}<select v-model="extra[proposal.id]" class="control"><option v-for="o in proposal.question.options" :key="o" :value="o">{{ o }}</option></select></label>
          <button type="button" class="ms-auto inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] px-2 text-sm font-medium text-[var(--c-accent)] hover:underline" @click="go(ids[ids.indexOf(at) + 1]!)">Next: {{ proposals[proposals.indexOf(proposal) + 1]?.title ?? 'Faults to correct' }}<Icon name="next" :size="14" /></button>
        </section>
      </div>
    </main>
  </div>
</template>
