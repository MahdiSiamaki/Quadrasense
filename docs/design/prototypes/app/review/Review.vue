<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import BrandMark from '@/design-system/BrandMark.vue'
import { corrected, decisions, first, groups, items, permissions, waiting, type Page } from './items'

/**
 * The rest of the study as one prototype. The picture is the product itself in a frame, built twice: as it is on `main`, and with
 * the changes in it. Every frame is a new page load, so each picture starts from the same made-up data.
 */
const ids = ['start', ...items.map((i) => i.code)]
const idOf = () => decodeURIComponent(location.hash.slice(1))
const at = ref(ids.includes(idOf()) ? idOf() : 'start')
const item = computed(() => items.find((i) => i.code === at.value))
function go(id: string) {
  at.value = id
  location.hash = id
  void nextTick(() => scrollTo({ top: 0 }))
}
const onHash = () => { if (ids.includes(idOf())) at.value = idOf() }

const look = reactive({ lang: 'en', theme: 'light', width: 1440, state: 'ready', version: 'proposed', compare: false, actual: false, full: false, page: 0 })
const page = computed<Page | undefined>(() => item.value?.pages[look.page])
/** Null when there is no such page today. */
const today = computed(() => (page.value?.today === null ? null : (page.value?.today ?? page.value?.route ?? null)))
const compare = computed(() => look.compare && today.value !== null)
const shown = computed(() => (compare.value ? ['today', 'proposed'] : [today.value === null ? 'proposed' : look.version]))
const NAMES: Record<string, string> = { today: 'Today', proposed: 'Proposed' }

const turn = ref(0)
function address(version: string) {
  const p = page.value!
  const said = new URLSearchParams({ lang: look.lang, theme: look.theme, state: look.state, item: item.value!.code })
  for (const key of ['look', 'fill', 'at', 'press'] as const) if (p[key]) said.set(key, p[key])
  return `${version}/index.html#~${said}~${version === 'today' ? today.value : p.route}`
}

// Fitting a 1440 px window into the room there is.
const room = ref<HTMLElement | null>(null)
const size = reactive({ w: 900, h: 620 })
function measure() {
  if (!room.value) return
  size.w = room.value.clientWidth
  size.h = look.full ? innerHeight - 56 : Math.max(420, Math.min(innerHeight - 210, 860))
}
const observer = new ResizeObserver(measure)
const side = computed(() => compare.value && size.w >= 900)
const each = computed(() => (side.value ? (size.w - 16) / 2 : size.w))
const edge = computed(() => (look.full ? 0 : 2))
const scale = computed(() => (look.actual ? 1 : Math.min(1, (each.value - edge.value) / look.width)))
const tall = computed(() => (compare.value && !side.value ? size.h / 2 : size.h))

const dark = matchMedia('(prefers-color-scheme: dark)')
const theme = () => (document.documentElement.dataset['theme'] = dark.matches ? 'dark' : 'light')
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') look.full = false }
onMounted(() => {
  theme()
  dark.addEventListener('change', theme)
  addEventListener('hashchange', onHash)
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
watch(at, () => Object.assign(look, { state: 'ready', page: 0 }), { flush: 'sync' })

/** The four small ideas have no code in the study. */
const coded = (code: string) => (/^[A-Z]{2}-\d/.test(code) ? code : '')
const titleOf = (code: string) => items.find((i) => i.code === code)!.title
const pick = 'inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 text-sm font-medium whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] aria-pressed:bg-[var(--c-accent-subtle)] aria-pressed:text-[var(--c-accent)]'
const set = 'inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-0.5'
const card = 'overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]'
const link = 'font-medium text-[var(--c-accent)] hover:underline'
</script>

<template>
  <div class="min-h-dvh bg-[var(--c-canvas)] text-[var(--c-text)]" :class="look.full ? '' : 'lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)]'">
    <aside v-if="!look.full" class="border-b bg-[var(--c-surface)] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-e lg:border-b-0">
      <div class="flex h-14 items-center gap-2.5 border-b px-4">
        <BrandMark :size="26" />
        <span class="leading-tight"><span class="block text-sm font-semibold">Quadrasense</span><span class="block text-xs text-[var(--c-text-secondary)]">The rest of the study, one prototype</span></span>
      </div>
      <label class="flex items-center gap-2 p-3 lg:hidden">
        <span class="text-sm font-medium">Show</span>
        <select class="control flex-1" :value="at" @change="go(($event.target as HTMLSelectElement).value)">
          <option value="start">Start here</option>
          <option v-for="i in items" :key="i.code" :value="i.code">{{ i.title }}</option>
        </select>
      </label>
      <nav aria-label="Features" class="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3 lg:flex">
        <a href="#start" :aria-current="at === 'start' ? 'page' : undefined" class="nav" @click.prevent="go('start')">Start here</a>
        <template v-for="g in groups" :key="g.key">
          <p class="mt-3 mb-1 px-2.5 text-xs text-[var(--c-text-muted)]">{{ g.title }}</p>
          <a v-for="i in items.filter((x) => x.group === g.key)" :key="i.code" :href="`#${i.code}`" :aria-current="at === i.code ? 'page' : undefined" class="nav" @click.prevent="go(i.code)">
            <span class="min-w-0 flex-1">{{ i.title }}</span><span class="tabular text-2xs text-[var(--c-text-muted)]">{{ coded(i.code) }}</span>
          </a>
        </template>
      </nav>
      <p class="hidden border-t p-4 text-xs text-pretty text-[var(--c-text-secondary)] lg:block">Every name, number and figure in the pictures is made up. Nothing you do in them is saved.</p>
    </aside>

    <main class="min-w-0">
      <!-- ============ Start ============ -->
      <div v-if="!item" class="mx-auto flex max-w-5xl flex-col gap-5 px-5 py-8">
        <header>
          <h1 class="text-2xl font-semibold tracking-tight text-balance">The rest of the study, in one prototype</h1>
          <p class="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">This is the product itself with {{ items.length }} more changes in it, on made-up data. Open an item, compare it with today, and use it: the buttons work. One yes covers all of them and the decisions below. Then I build, test and merge everything together.</p>
          <p class="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">Short of time? These six change the most:
            <template v-for="(code, n) in first" :key="code">{{ n === 0 ? ' ' : n === first.length - 1 ? ' and ' : ', ' }}<a :href="`#${code}`" :class="link" @click.prevent="go(code)">{{ titleOf(code) }}</a></template>.
          </p>
        </header>
        <section :class="card">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">The decisions your yes includes</h2>
          <ul class="divide-y">
            <li v-for="d in decisions" :key="d.title" class="grid gap-x-5 gap-y-0.5 px-4 py-2.5 text-sm sm:grid-cols-[15rem_1fr]">
              <a :href="`#${d.item}`" :class="link" @click.prevent="go(d.item)">{{ d.title }}</a><span class="text-pretty text-[var(--c-text-secondary)]">{{ d.text }}</span>
            </li>
          </ul>
          <div class="overflow-x-auto border-t px-4 py-3">
            <h3 class="text-sm font-medium">Four new permissions</h3>
            <table class="mt-1 w-full min-w-[36rem] text-sm">
              <tbody class="divide-y"><tr v-for="p in permissions" :key="p.name" class="[&>td]:py-2"><td class="font-mono text-xs">{{ p.name }}</td><td class="text-[var(--c-text-secondary)]">{{ p.does }}</td><td class="text-end">{{ p.roles }}</td></tr></tbody>
            </table>
          </div>
        </section>
        <section v-for="g in groups" :key="g.key" :class="card">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ g.title }}</h2>
          <ul class="divide-y">
            <li v-for="i in items.filter((x) => x.group === g.key)" :key="i.code" class="flex items-baseline gap-4 px-4 py-2.5">
              <span class="min-w-0 flex-1"><a :href="`#${i.code}`" class="text-sm" :class="link" @click.prevent="go(i.code)">{{ i.title }}</a><span class="mt-0.5 block text-xs text-pretty text-[var(--c-text-secondary)]">{{ i.summary }}</span></span>
              <span class="tabular shrink-0 text-xs text-[var(--c-text-muted)]">{{ coded(i.code) }}</span>
            </li>
          </ul>
        </section>
        <section :class="card">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">Not in it, because it waits for something</h2>
          <ul class="divide-y">
            <li v-for="w in waiting" :key="w.title" class="grid gap-x-5 gap-y-0.5 px-4 py-2.5 text-sm sm:grid-cols-[15rem_1fr_auto]">
              <span class="font-medium">{{ w.title }}</span><span class="text-pretty text-[var(--c-text-secondary)]">{{ w.text }}</span><span class="tabular text-xs text-[var(--c-text-muted)]">{{ w.code }}</span>
            </li>
          </ul>
        </section>
        <section :class="card">
          <h2 class="border-b px-4 py-2.5 text-sm font-semibold">Small faults of today, corrected on the way</h2>
          <ul class="divide-y"><li v-for="c in corrected" :key="c" class="px-4 py-2.5 text-sm text-pretty text-[var(--c-text-secondary)]">{{ c }}</li></ul>
        </section>
      </div>

      <!-- ============ One item ============ -->
      <div v-else :class="look.full ? '' : 'px-5 py-5'">
        <header v-if="!look.full"><h1 class="text-xl font-semibold tracking-tight">{{ item.title }}</h1><p class="mt-0.5 text-sm text-pretty text-[var(--c-text-secondary)]">{{ item.summary }}</p></header>

        <div class="flex items-center gap-2" :class="look.full ? 'h-14 overflow-x-auto border-b bg-[var(--c-surface)] px-4' : 'mt-4 flex-wrap'">
          <div v-if="today !== null" role="group" aria-label="Version" :class="set">
            <button v-for="v in ['today', 'proposed']" :key="v" type="button" :class="pick" :aria-pressed="!compare && look.version === v" @click="((look.compare = false), (look.version = v))">{{ NAMES[v] }}</button>
            <button v-if="!look.full" type="button" :class="pick" :aria-pressed="compare" @click="look.compare = !look.compare">Side by side</button>
          </div>
          <div v-if="item.pages.length > 1" role="group" aria-label="Page" :class="set"><button v-for="(p, i) in item.pages" :key="p.label" type="button" :class="pick" :aria-pressed="look.page === i" @click="look.page = i">{{ p.label }}</button></div>
          <button v-if="look.full" type="button" class="ms-auto" :class="pick" @click="look.full = false">Back to the list</button>
        </div>
        <div v-if="!look.full" class="mt-2 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Language" :class="set"><button v-for="[v, name] in [['en', 'English'], ['fa', 'فارسی']]" :key="v" type="button" :class="pick" :lang="v" :aria-pressed="look.lang === v" @click="look.lang = v!">{{ name }}</button></div>
          <div role="group" aria-label="Theme" :class="set"><button v-for="[v, name] in [['light', 'Light'], ['dark', 'Dark']]" :key="v" type="button" :class="pick" :aria-pressed="look.theme === v" @click="look.theme = v!">{{ name }}</button></div>
          <div role="group" aria-label="Window width" :class="set"><button v-for="w in [1280, 1440, 1920]" :key="w" type="button" class="tabular" :class="pick" :aria-pressed="look.width === w" @click="look.width = w">{{ w }}</button></div>
          <div role="group" aria-label="State" :class="set"><button v-for="[v, name] in [['ready', 'Ready'], ['loading', 'Loading'], ['empty', 'Empty'], ['error', 'Error']]" :key="v" type="button" :class="pick" :aria-pressed="look.state === v" @click="look.state = v!">{{ name }}</button></div>
          <div :class="set"><button type="button" :class="pick" @click="turn++">Start over</button><button type="button" :class="pick" :aria-pressed="look.actual" @click="look.actual = !look.actual">Actual size</button><button type="button" :class="pick" @click="look.full = true">Fill the window</button></div>
        </div>

        <div ref="room" class="flex gap-4" :class="[look.full ? '' : 'mt-3', side ? '' : 'flex-col']">
          <figure v-for="v in shown" :key="v" class="min-w-0" :style="{ width: `${Math.min(each, look.width * scale + edge)}px` }">
            <figcaption v-if="!look.full" class="mb-1.5 flex min-h-5 flex-wrap items-baseline gap-x-2 text-xs text-[var(--c-text-secondary)]">
              <span class="font-medium text-[var(--c-text)]">{{ NAMES[v] }}</span>
              <span v-if="!compare" class="text-pretty">{{ v === 'today' ? 'As it is now, with made-up data.' : `Try it: ${item.tryIt}` }}</span>
            </figcaption>
            <div :class="[look.actual ? 'overflow-x-auto overflow-y-hidden' : 'overflow-hidden', look.full ? '' : 'rounded-[var(--radius-lg)] border']" :style="{ height: `${tall}px`, background: look.theme === 'dark' ? '#14161b' : '#f8fafc' }">
              <div class="overflow-hidden" :style="{ width: `${look.width * scale}px`, height: `${tall - edge}px` }">
                <iframe
                  :key="address(v) + turn" :src="address(v)" :title="`${item.title}: ${NAMES[v]}`" allow="fullscreen" class="block origin-top-left border-0"
                  :style="{ width: `${look.width}px`, height: `${(tall - edge) / scale}px`, transform: scale === 1 ? undefined : `scale(${scale})` }"
                />
              </div>
            </div>
          </figure>
        </div>

        <template v-if="!look.full">
          <div class="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-[1fr_1.2fr_1fr]">
            <section v-for="[title, lines] in ([['Today', item.problem], ['What changes', item.change], ['What is lost', item.lost]] as Array<[string, string[]]>)" :key="title">
              <h2 class="text-sm font-semibold">{{ title }}</h2>
              <ul class="mt-1.5 flex flex-col gap-1.5 text-sm text-pretty text-[var(--c-text-secondary)]"><li v-for="x in lines" :key="x" class="flex gap-2"><span class="mt-2 size-1 shrink-0 rounded-full bg-[var(--c-text-muted)]" /><span>{{ x }}</span></li></ul>
            </section>
          </div>
          <p class="mt-6 border-t pt-3 text-end text-sm">
            <button v-if="ids[ids.indexOf(at) + 1]" type="button" :class="link" @click="go(ids[ids.indexOf(at) + 1]!)">Next: {{ items[items.indexOf(item) + 1]!.title }}</button>
            <button v-else type="button" :class="link" @click="go('start')">Back to the start</button>
          </p>
        </template>
      </div>
    </main>
  </div>
</template>

<style scoped>
.nav {
  display: flex;
  min-height: 2.25rem;
  align-items: center;
  gap: 0.625rem;
  border-radius: var(--radius-md);
  padding: 0.25rem 0.625rem;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--c-text-secondary);
}
.nav:hover {
  background: var(--c-surface-hover);
  color: var(--c-text);
}
.nav[aria-current='page'] {
  background: var(--c-surface-sunken);
  color: var(--c-text);
}
</style>
