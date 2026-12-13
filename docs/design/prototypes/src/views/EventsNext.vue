<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import { EVENTS, SOURCES } from '../data'
import Check from '../parts/Check.vue'
import Field from '../parts/Field.vue'
import HelpTip from '../parts/HelpTip.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PeriodField, { type Period } from '../parts/PeriodField.vue'
import Pill from '../parts/Pill.vue'
import Search from '../parts/Search.vue'
import Select from '../parts/Select.vue'
import { usePopover } from '../usePopover'
import { l, n, stage } from '../useStage'

/**
 * Proposal 3 on Operational logs. Filters above, what they found below; the order and the page size belong to the
 * table and stand with it. Every filter acts at once, shows as a chip while it is on, and is undone from there.
 */
const { t } = useI18n()
const blank = { term: '', level: '', kind: '', method: '', status: '', source: '', slow: false, current: false }
type Filter = keyof typeof blank
const f = ref({ ...blank, level: stage.state === 'empty' ? 'critical' : '' })
const period = ref<Period>({ preset: '1d', from: '2026-12-13', to: '2026-12-13', start: '00:00', end: '23:59' })
const more = ref(stage.page === 'more')
const order = ref('newest')
const size = ref('25')
const opened = ref('')
const shown = ref(stage.state)

const options = (values: string[], label = (v: string) => v) => [{ value: '', label: t('logs.any') }, ...values.map((v) => ({ value: v, label: label(v) }))]
const sources = computed(() => [{ value: '', label: l('All routes', 'همهٔ مسیرها') }, ...SOURCES.map((s) => ({ value: s.route, label: `${s.method} ${s.route}  (${n(s.count)})` }))])
const hidden = computed(() => [f.value.kind, f.value.method, f.value.status, f.value.slow, f.value.current].filter(Boolean).length)
const chips = computed(() => {
  const v = f.value
  const all: Array<[Filter, string | false]> = [
    ['term', !!v.term && `${t('screens.audit.search')}: ${v.term}`],
    ['level', !!v.level && `${t('logs.level')}: ${t(`logs.${v.level}`)}`],
    ['source', v.source],
    ['kind', !!v.kind && `${t('logs.kind')}: ${t(`logs.${v.kind}`)}`],
    ['method', !!v.method && `${t('logs.method')}: ${v.method}`],
    ['status', !!v.status && `${t('logs.status')}: ${v.status}`],
    ['slow', v.slow && l('1 second or longer', 'یک ثانیه یا بیشتر')],
    ['current', v.current && t('archive.current')],
  ]
  return all.filter((c): c is [Filter, string] => !!c[1])
})
const clear = (key?: Filter) => (f.value = key ? { ...f.value, [key]: blank[key] } : { ...blank })

const rows = computed(() => {
  const v = f.value
  const term = v.term.toLowerCase()
  return EVENTS.filter(
    (e) =>
      (!v.level || e.level === v.level) && (!v.source || e.route === v.source) && (!v.method || e.method === v.method) && (!v.status || String(e.status) === v.status) &&
      (!v.slow || e.ms >= 1000) && v.kind !== 'service' && (!term || `${e.method} ${e.route}`.toLowerCase().includes(term)),
  ).sort((a, b) => (order.value === 'newest' ? b.at.localeCompare(a.at) : b.ms - a.ms))
})
const total = computed(() => (chips.value.length ? rows.value.length * 7 : 18426))
const errors = computed(() => (chips.value.length ? rows.value.filter((r) => r.level === 'error').length * 7 : 214))
const slow = computed(() => (chips.value.length ? rows.value.filter((r) => r.ms >= 1000).length * 7 : 61))
const tone = { info: 'neutral', warning: 'warning', error: 'danger' } as const

const exportButton = ref<HTMLElement | null>(null)
const exportCard = ref<HTMLElement | null>(null)
const { open: exporting, place: exportPlace, close: closeExport } = usePopover(exportButton, exportCard, { align: 'end' })
</script>

<template>
  <section data-first class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4" :aria-label="l('Filters', 'فیلترها')">
    <div class="grid grid-cols-[minmax(13rem,2fr)_minmax(12.5rem,1.2fr)_minmax(7.5rem,0.7fr)_minmax(11rem,1.3fr)_auto] items-end gap-3">
      <Field v-slot="{ id }" :label="t('screens.audit.search')"><Search :id="id" v-model="f.term" :placeholder="l('Route, exception or request ID', 'مسیر، نوع خطا یا شناسهٔ درخواست')" /></Field>
      <Field v-slot="{ id }" :label="t('analysis.window')"><PeriodField :id="id" v-model="period" times all /></Field>
      <Field v-slot="{ id }" :label="t('logs.level')"><Select :id="id" v-model="f.level" :options="options(['info', 'warning', 'error', 'critical'], (v) => t(`logs.${v}`))" /></Field>
      <Field v-slot="{ id }" :label="l('Route', 'مسیر')"><Select :id="id" v-model="f.source" :options="sources" /></Field>
      <Button class="h-(--control-h)" :aria-expanded="more" aria-controls="more-filters" @click="more = !more">
        <Icon name="filter" :size="15" />{{ l('More filters', 'فیلترهای بیشتر') }}
        <span v-if="hidden" class="tabular grid size-4.5 place-items-center rounded-full bg-[var(--c-accent)] text-2xs text-[var(--c-accent-text)]">{{ n(hidden) }}</span>
        <Icon name="down" :size="14" class="motion-safe:transition-transform motion-safe:duration-(--duration-popover)" :class="more ? 'rotate-180' : ''" />
      </Button>
    </div>

    <div v-if="more" id="more-filters" class="mt-4 grid grid-cols-[1fr_1fr_1fr_auto_auto] items-end gap-x-5 gap-y-3 border-t pt-4">
      <Field v-slot="{ id }" :label="t('logs.kind')"><Select :id="id" v-model="f.kind" :options="options(['http', 'service'], (v) => t(`logs.${v}`))" /></Field>
      <Field v-slot="{ id }" :label="t('logs.method')"><Select :id="id" v-model="f.method" :options="options(['GET', 'POST'])" /></Field>
      <Field v-slot="{ id }" :label="t('logs.status')"><Select :id="id" v-model="f.status" :options="options(['200', '404', '500'])" /></Field>
      <Check v-model="f.slow" :label="l('1 second or longer', 'یک ثانیه یا بیشتر')" />
      <Check v-model="f.current" :label="t('archive.current')" />
    </div>

    <div v-if="chips.length" class="mt-3 flex flex-wrap items-center gap-2" role="group" :aria-label="l('Filters in use', 'فیلترهای فعال')">
      <span v-for="[key, text] in chips" :key="key" class="inline-flex h-6 items-center gap-1 rounded-full bg-[var(--c-accent-subtle)] ps-2.5 text-xs text-[var(--c-accent)]">
        <bdi>{{ text }}</bdi>
        <button type="button" class="grid size-6 place-items-center rounded-full hover:bg-[var(--c-surface)]" :aria-label="`${t('actions.remove')}: ${text}`" @click="clear(key)"><Icon name="close" :size="12" /></button>
      </span>
      <button type="button" class="h-6 rounded-[var(--radius-sm)] px-1.5 text-xs font-medium text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" @click="clear()">{{ t('actions.clearAll') }}</button>
    </div>
  </section>

  <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]" :aria-label="t('monitor.events')">
    <div class="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-2 border-b px-4 py-2 text-sm">
      <template v-if="shown === 'ready'">
        <p class="tabular font-semibold" role="status">{{ l(`${n(total)} events`, `${n(total)} رویداد`) }}</p>
        <p class="tabular flex flex-wrap items-center gap-x-5 text-[var(--c-text-secondary)]">
          <span>{{ l('Errors', 'خطا') }} <b class="font-medium" :class="errors ? 'text-[var(--c-danger-text)]' : 'text-[var(--c-text)]'">{{ n(errors) }}</b></span>
          <span>{{ l('Slow', 'کند') }} <b class="font-medium text-[var(--c-text)]">{{ n(slow) }}</b></span>
          <span class="inline-flex items-center gap-1">
            <span>{{ t('analysis.p95') }} <b class="font-medium text-[var(--c-text)]">{{ n(412) }} {{ l('ms', 'میلی‌ثانیه') }}</b></span>
            <HelpTip article="logs" :label="t('analysis.p95')" :text="l('95 of every 100 requests were answered within this time.', 'از هر ۱۰۰ درخواست، ۹۵ مورد در این زمان یا کمتر پاسخ گرفته است.')" />
          </span>
        </p>
      </template>
      <span v-else class="text-[var(--c-text-muted)]">{{ shown === 'loading' ? t('states.loading') : '' }}</span>
      <div class="ms-auto flex items-center gap-2">
        <Select v-model="order" class="w-36" :label="t('logs.sort')" :options="[{ value: 'newest', label: t('logs.newest') }, { value: 'slowest', label: t('logs.slowest') }]" />
        <span ref="exportButton"><Button class="h-(--control-h)" aria-haspopup="dialog" :aria-expanded="exporting" :disabled="shown !== 'ready' || !rows.length" @click="exporting = !exporting"><Icon name="download" :size="15" />{{ l('Export', 'خروجی') }}</Button></span>
        <Teleport to="body">
          <div v-if="exporting" ref="exportCard" role="dialog" :aria-label="l('Export', 'خروجی')" :style="exportPlace" class="fixed z-50 w-72 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-3 text-sm shadow-[var(--shadow-md)] transition-[opacity,scale] duration-(--duration-popover) ease-out starting:opacity-0 motion-safe:starting:scale-[0.97]">
            <p class="font-medium">{{ total > 10000 ? l(`${n(total)} events match`, `${n(total)} رویداد مطابقت دارد`) : t('logs.download', { n: n(total) }) }}</p>
            <p v-if="total > 10000" class="mt-1 text-pretty text-[var(--c-text-secondary)]">{{ l('An export holds at most 10,000. Narrow the filters, or take the newest 10,000.', 'هر خروجی حداکثر ۱۰٬۰۰۰ مورد دارد. فیلترها را محدود کنید یا ۱۰٬۰۰۰ مورد جدیدتر را بگیرید.') }}</p>
            <div class="mt-3 flex gap-2"><Button size="sm" variant="primary" @click="closeExport()">CSV</Button><Button size="sm" @click="closeExport()">JSON</Button></div>
          </div>
        </Teleport>
      </div>
    </div>

    <div v-if="shown === 'loading'" aria-busy="true" :aria-label="t('states.loading')">
      <div v-for="i in 10" :key="i" class="flex h-10 items-center gap-8 border-b px-4">
        <span v-for="w in ['w-36', 'w-16', 'w-80', 'w-10', 'w-14']" :key="w" class="h-3 rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] motion-safe:animate-shimmer" :class="w" />
      </div>
    </div>
    <div v-else-if="shown === 'error'" class="p-4">
      <Notice tone="danger">
        {{ l('The archive did not answer. Your filters are kept.', 'آرشیو پاسخ نداد. فیلترهای شما حفظ شده‌اند.') }}
        <template #action><Button size="sm" @click="shown = 'ready'">{{ t('states.tryAgain') }}</Button></template>
      </Notice>
    </div>
    <div v-else-if="!rows.length" class="flex flex-col items-center gap-3 py-16 text-center">
      <Icon name="search" :size="22" class="text-[var(--c-text-muted)]" />
      <p class="font-medium">{{ l('No events match these filters', 'رویدادی با این فیلترها پیدا نشد') }}</p>
      <Button size="sm" @click="clear(); shown = 'ready'">{{ t('logs.clear') }}</Button>
    </div>
    <table v-else class="w-full text-sm">
      <thead class="border-b text-xs text-[var(--c-text-secondary)]">
        <tr>
          <th scope="col" class="w-10"><span class="sr-only">{{ t('logs.detail') }}</span></th>
          <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('logs.time') }}</th>
          <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('logs.level') }}</th>
          <th scope="col" class="px-3 py-2 text-start font-medium">{{ l('Route', 'مسیر') }}</th>
          <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('logs.status') }}</th>
          <th scope="col" class="px-3 py-2 pe-4 text-end font-medium">{{ t('logs.elapsed') }}</th>
        </tr>
      </thead>
      <tbody class="divide-y">
        <template v-for="e in rows" :key="e.id">
          <tr class="hover:bg-[var(--c-surface-hover)]">
            <td class="ps-2">
              <button type="button" class="grid size-7 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-sunken)]" :aria-label="`${t('logs.detail')}: ${e.method} ${e.route}`" :aria-expanded="opened === e.id" @click="opened = opened === e.id ? '' : e.id">
                <Icon name="next" :size="14" class="motion-safe:transition-transform" :class="opened === e.id ? 'rotate-90' : 'rtl:-scale-x-100'" />
              </button>
            </td>
            <td class="tabular px-3 py-1.5 whitespace-nowrap"><DateText :value="e.at" as="datetime" /></td>
            <td class="px-3 py-1.5"><Pill :tone="tone[e.level]" :dot="e.level !== 'info'">{{ t(`logs.${e.level}`) }}</Pill></td>
            <td class="px-3 py-1.5 font-mono text-xs"><bdi dir="ltr"><span class="text-[var(--c-text-muted)]">{{ e.method }}</span> {{ e.route }}</bdi></td>
            <td class="tabular px-3 py-1.5 text-end"><bdi dir="ltr">{{ e.status }}</bdi></td>
            <td class="tabular px-3 py-1.5 pe-4 text-end whitespace-nowrap">{{ n(e.ms) }} {{ l('ms', 'میلی‌ثانیه') }}</td>
          </tr>
          <tr v-if="opened === e.id" class="bg-[var(--c-surface-sunken)]">
            <td />
            <td colspan="5" class="px-3 py-3">
              <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-xs">
                <dt class="text-[var(--c-text-secondary)]">{{ t('logs.trace') }}</dt>
                <dd><bdi dir="ltr" class="font-mono">{{ e.request }}</bdi></dd>
                <dt class="text-[var(--c-text-secondary)]">{{ l('Route as registered', 'مسیر ثبت‌شده در سرور') }}</dt>
                <dd><bdi dir="ltr" class="font-mono">{{ e.raw }}</bdi></dd>
              </dl>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
    <div v-if="shown === 'ready' && rows.length" class="flex flex-wrap items-center border-t">
      <Pagination class="flex-1 border-t-0!" :page="1" :page-size="Number(size)" :total="total" />
      <Select v-model="size" class="me-4 w-28" :label="t('archive.size')" :options="['25', '50', '100', '200'].map((v) => ({ value: v, label: l(`${n(Number(v))} rows`, `${n(Number(v))} ردیف`) }))" />
    </div>
    <p class="border-t px-4 py-2 text-xs text-[var(--c-text-muted)]"><span>{{ t('archive.saved') }} <DateText value="2026-12-13T15:04:50Z" as="time" /></span></p>
  </section>
</template>
