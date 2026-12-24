<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useDashboardList } from '@/api/dashboards'
import { useDeviceSearch } from '@/api/devices'
import Icon, { type IconName } from '@/design-system/Icon.vue'
import NavIcon, { type NavIconName } from '@/design-system/NavIcon.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import { TEMPLATES, templateName } from '@/features/dashboard/templates'
import { KIND_NAME, KIND_PERMISSION, readIdentifier } from '@/features/explorer/identifier'
import { links } from '@/features/help/articles'
import { normalize, search } from '@/features/help/articles/search'
import { useArticles } from '@/features/help/articles/words'
import { deviceName } from '@/lib/device-name'
import { isolated } from '@/lib/format'
import { handOver } from '@/lib/prefill'
import { placesFor } from './places'
import { useSearch } from './useSearch'

/**
 * Search from anywhere (NF-19): pages, dashboards, device models and help, by keyboard. An identifier is not searched
 * here - it goes to Explorer, where a look-up is allowed or refused and written to the audit log as every other is.
 */
interface Hit { label: string; more?: string | undefined; to: string; nav?: NavIconName; icon?: IconName; identifier?: string }

const { t } = useI18n()
const router = useRouter()
const { user, can } = useAuth()
const { open, show, hide } = useSearch()

const dialog = ref<HTMLDialogElement | null>(null)
const list = ref<HTMLElement | null>(null)
const text = ref('')
/** What the server is asked: the words, once the typing has stopped for a moment. */
const asked = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
watch(text, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => { asked.value = value.trim() }, 200)
})
watch([open, dialog], ([on, element]) => {
  if (!element) return
  if (on && !element.open) {
    text.value = asked.value = ''
    element.showModal()
  }
  if (!on && element.open) element.close()
}, { flush: 'post' })

function onKey(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.code === 'KeyK') {
    event.preventDefault()
    if (open.value) hide()
    // A dialog that is open keeps what was typed in it.
    else if (!document.querySelector('dialog[open]')) show()
  }
}
window.addEventListener('keydown', onKey)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearTimeout(timer)
})

const words = computed(() => normalize(text.value).split(' ').filter(Boolean))
const fits = (...labels: (string | undefined)[]) => {
  const all = normalize(labels.join(' ')).replace(/ /g, '')
  return words.value.every((word) => all.includes(word))
}
const read = computed(() => readIdentifier(text.value, 'auto'))
const identifier = computed<Hit[]>(() => {
  const r = read.value
  if (!r.ok) return r.tac && can(Permission.DeviceView) ? [{ label: t('search.tac', { tac: isolated(r.tac) }), to: `/devices/${r.tac}`, nav: 'devices' }] : []
  if (!can(KIND_PERMISSION[r.resolved.kind])) return []
  return [{ label: t('search.lookUp', { identifier: isolated(text.value.trim()) }), more: KIND_NAME[r.resolved.kind], to: '/explorer', nav: 'explorer', identifier: text.value }]
})

const places = computed(() => placesFor(user.value?.permissions ?? []))
const pages = computed<Hit[]>(() => places.value
  .filter((p) => (words.value.length ? fits(p.label, p.parent) : !p.parent))
  .map((p) => ({ label: p.label, more: p.parent, to: p.to, nav: p.icon }))
  .sort((a, b) => Number(!fits(a.label)) - Number(!fits(b.label))).slice(0, words.value.length ? 6 : 12))

const boards = useDashboardList()
const dashboards = computed<Hit[]>(() => !words.value.length ? [] : [
  ...[...(boards.data.value?.mine ?? []), ...(boards.data.value?.sharedWithMe ?? [])].map((d) => ({ label: d.name, to: `/dashboards/${d.id}` })),
  ...TEMPLATES.map((one) => ({ label: templateName(one), more: t('search.template'), to: `/dashboards/templates/${one.key}` })),
].filter((d) => fits(d.label)).slice(0, 5).map((d) => ({ ...d, nav: 'dashboard' as const })))

const models = useDeviceSearch(() => ({ query: asked.value, pageSize: 12 }), () => open.value && asked.value.length >= 2 && can(Permission.DeviceView) && !identifier.value.length)
const devices = computed<Hit[]>(() => {
  if (asked.value.length < 2 || identifier.value.length || text.value.trim() !== asked.value) return []
  const seen = new Set<string>()
  return (models.data.value?.items ?? []).flatMap((d) => {
    const label = deviceName(d.brand, d.marketingName ?? d.model)
    // One name can stand for many TACs. The first is the one with the most bindings; its page names the others.
    if (!label || seen.has(label)) return []
    seen.add(label)
    return [{ label, more: d.vendor ?? undefined, to: `/devices/${d.tac}`, nav: 'devices' as const }]
  }).slice(0, 5)
})

const articles = useArticles()
const help = computed<Hit[]>(() => words.value.length ? search(articles.value, text.value).slice(0, 4).map((f) => ({
  label: articles.value[f.id].title, more: articles.value[links[f.id].topic].title, to: `/help/${f.id}${f.part ? '#' + f.part : ''}`, icon: 'help' as const,
})) : [])

const groups = computed(() => {
  let at = 0
  return ([['identifier', identifier.value], ['pages', pages.value], ['dashboards', dashboards.value], ['devices', devices.value], ['help', help.value]] as const)
    .filter(([, hits]) => hits.length).map(([key, hits]) => ({ key, hits: hits.map((hit) => ({ ...hit, at: at++ })) }))
})
const hits = computed(() => groups.value.flatMap((group) => group.hits))
const active = ref(0)
watch(text, () => { active.value = 0 })
const current = computed(() => hits.value[Math.min(active.value, hits.value.length - 1)])

function move(step: number) {
  const n = hits.value.length
  if (!n) return
  active.value = ((current.value?.at ?? 0) + step + n) % n
  void nextTick(() => list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }))
}
async function go(hit: Hit | undefined) {
  if (!hit) return
  hide()
  if (hit.identifier) handOver('explorer', hit.identifier)
  await router.push(hit.to)
}
</script>

<template>
  <dialog
    ref="dialog" :aria-label="t('search.title')"
    class="mx-auto mt-[12vh] mb-auto w-[calc(100vw-2rem)] max-w-xl overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-0 text-[var(--c-text)] shadow-[var(--shadow-md)] backdrop:bg-black/40"
    @close="hide" @click="($event.target === dialog) && hide()"
  >
    <div v-if="open">
      <div class="flex items-center gap-3 border-b px-4">
        <Icon name="search" class="text-[var(--c-text-muted)]" />
        <input
          v-model="text" type="text" role="combobox" autofocus autocomplete="off" spellcheck="false" aria-expanded="true" aria-controls="search-results" aria-autocomplete="list"
          class="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-[var(--c-text-muted)]" :aria-label="t('search.title')" :placeholder="t('search.example')"
          :aria-activedescendant="current ? `search-hit-${current.at}` : undefined"
          @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.enter.prevent="!$event.isComposing && go(current)"
        />
      </div>
      <div id="search-results" ref="list" role="listbox" :aria-label="t('search.results')" class="relative max-h-[min(27rem,60vh)] overflow-y-auto overscroll-contain p-2">
        <div v-for="group in groups" :key="group.key" role="group" :aria-labelledby="`search-group-${group.key}`">
          <p :id="`search-group-${group.key}`" class="px-2.5 pt-2 pb-1 text-2xs font-semibold tracking-wider text-[var(--c-text-muted)] uppercase">{{ t(`search.groups.${group.key}`) }}</p>
          <div
            v-for="hit in group.hits" :id="`search-hit-${hit.at}`" :key="hit.at" role="option" :aria-selected="hit.at === current?.at"
            class="flex min-h-9 cursor-pointer items-center gap-3 rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm" :class="{ 'bg-[var(--c-surface-sunken)]': hit.at === current?.at }"
            @mousemove="active = hit.at" @click="go(hit)"
          >
            <NavIcon v-if="hit.nav" :name="hit.nav" :size="16" class="text-[var(--c-text-muted)]" />
            <Icon v-else-if="hit.icon" :name="hit.icon" class="text-[var(--c-text-muted)]" />
            <bdi class="truncate-name min-w-0 flex-1">{{ hit.label }}</bdi>
            <bdi v-if="hit.more" class="shrink-0 text-xs text-[var(--c-text-muted)]">{{ hit.more }}</bdi>
          </div>
        </div>
        <p v-if="!hits.length" class="px-2.5 py-6 text-center text-sm text-[var(--c-text-secondary)]" role="status">{{ t('search.nothing') }}</p>
      </div>
      <p class="border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">{{ t('search.keys') }}</p>
    </div>
  </dialog>
</template>
