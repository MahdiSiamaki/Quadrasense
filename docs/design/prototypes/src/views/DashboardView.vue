<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { openArticle } from '../articles'
import { calendarOf } from '../calendars'
import { RULES, TYPES } from '../data'
import Frame from '../parts/Frame.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PageHeader from '../parts/PageHeader.vue'
import Pill from '../parts/Pill.vue'
import Select from '../parts/Select.vue'
import Widget from '../parts/Widget.vue'
import { l, n, ordered, persian, stage } from '../useStage'

/**
 * Proposal 7: the Security & Risk template, whose second card left the hole in the screenshot. The same eight cards in
 * every version; only the rule that sizes and places them changes, so the versions can be compared.
 *
 * a. Cards of one row end together: a chart grows to its row, a list shows its first rows and opens the rest in place.
 * b. Cards keep their own height and the next one moves up. c. One card to a row.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const loading = computed(() => stage.state === 'loading')
const day = computed(() => calendarOf(stage.lang).read('2026-12-12'))
const before = computed(() => calendarOf(stage.lang).read('2026-12-09'))
const range = ref('90')
const ranges = computed(() => [30, 90, 180].map((d) => ({ value: String(d), label: l(`Last ${d} days of data`, `${n(d)} روز آخر داده`) })))

const WINDOWS = [30, 30, 0, 0, 30, 7, 20, 7]
const FLOORS = [283, 271, 340, 290, 188, 92, 41, 4]
const rules = computed(() =>
  RULES.map((r, i) => ({
    ...r,
    title: ordered(t(`risk.rules.${r.rule}.title`)),
    level: (i === 2 || i === 3 || i % 3 ? 'Anomaly' : 'RiskSignal') as 'Anomaly' | 'RiskSignal',
    held: i !== 2 && i !== 3 && i % 3 !== 0,
    most: (i === 2 || i === 3 || i % 3 ? 'Anomaly' : 'RiskSignal') as 'Anomaly' | 'RiskSignal',
    why: i === 2 || i === 3 ? l('An all-time count gathers ordinary changes', 'شمارش کل تاریخچه، تغییرات عادی را هم در بر دارد') : i % 3 ? l('Held by shifted IMEIs, SIMs with several numbers', 'نگه‌داشته به سبب IMEI جابه‌جاشده و سیم‌کارت چندشماره‌ای') : l('Every day of the window has data', 'همهٔ روزهای بازه داده دارند'),
    window: WINDOWS[i]! ? l(`${WINDOWS[i]} days to ${before.value}`, `${n(WINDOWS[i]!)} روز تا ${before.value}`) : l('All time', 'همهٔ زمان‌ها'),
    span: WINDOWS[i]!,
    more: FLOORS[i]!,
    aside: (i * 5.3) % 17,
    flagged: WINDOWS[i]! ? Math.max(1, Math.round(WINDOWS[i]! * 0.3)) : 0,
  })),
)
const percent = (value: number) => (persian.value ? `${value.toLocaleString('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}٪` : `${value.toFixed(1)}%`)

/** How many rows a list shows before "Show all": enough to be useful, few enough for two cards to end together. */
const FIRST = 5
const open = ref<Record<string, boolean>>({})
const shown = <T,>(key: string, rows: readonly T[], first = FIRST) => (today.value || stage.v === 'c' || open.value[key] ? rows : rows.slice(0, first))

const days = Array.from({ length: 88 }, (_, i) => {
  const wave = i > 44 && i < 58 ? 62 : i > 12 && i < 24 ? 24 : 9
  const all = wave + ((i * 37) % 19)
  return { all, counted: Math.round(all * (0.2 + ((i * 13) % 20) / 100)), flagged: i > 40 }
})
const buckets = Array.from({ length: 16 }, (_, i) => ({ before: Math.max(6, 98 - i * 7.2 + (i > 10 ? (i * 5) % 9 : 0)), clean: Math.max(4, 96 - i * 7.4 + (i > 10 ? (i * 5) % 8 : 0)), listed: i > 9 }))
const most = Math.max(...TYPES.map((x) => x.count))
const total = TYPES.reduce((sum, x) => sum + x.count, 0)
const stale = computed(() =>
  l(
    `The data has changed since these measures were computed - a new, late or corrected day, a GSMA version activated, or the storage floors changed. New measures are computed while the import worker is idle. Until then, this is as of ${before.value}.`,
    `داده‌ها پس از محاسبهٔ این سنجه‌ها تغییر کرده‌اند: روزی جدید، دیررس یا اصلاح‌شده، فعال شدن نسخه‌ای از GSMA یا تغییر حد ذخیره‌سازی. سنجه‌های جدید هنگام بیکار بودن پردازشگر ورود محاسبه می‌شوند. تا آن زمان این ارقام مربوط به ${before.value} است.`,
  ),
)
const ran = ref<Record<string, boolean>>({})
const half = computed(() => (stage.v === 'c' ? 'col-span-12' : 'col-span-6'))
const th = computed(() => (today.value ? 'bg-[var(--c-surface-sunken)] px-2 py-1.5 text-start font-medium' : 'px-2 pb-2 text-start font-medium first:ps-0 last:pe-0'))
const td = computed(() => (today.value ? 'px-2 py-1.5' : 'h-10 px-2 first:ps-0 last:pe-0'))
const lists = computed(() => [
  { id: 'sims', title: l('SIMs in many handsets, 30 days', 'سیم‌کارت‌ها در گوشی‌های متعدد، ۳۰ روز'), rule: rules.value[4]! },
  { id: 'imeis', title: l('Handsets with many SIMs, 30 days', 'گوشی‌ها با سیم‌کارت‌های متعدد، ۳۰ روز'), rule: rules.value[0]! },
])
</script>

<template>
  <Frame current="dashboard" :bar="today" :crumbs="[t('nav.dashboard'), l('Dashboard template', 'قالب داشبورد')]">
    <template #header>
      <PageHeader v-if="!today" :title="l('Security & Risk', 'امنیت و ریسک')" article="risk" fresh>
        <template #badge>
          <button type="button" class="grid size-7 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :aria-label="l('Choose another dashboard', 'انتخاب داشبورد دیگر')"><Icon name="down" /></button>
          <Pill :dot="false">{{ l('Template', 'قالب') }}</Pill>
        </template>
        <template #actions>
          <Select v-model="range" class="w-44" :label="l('Range', 'بازه')" :options="ranges" />
          <Button class="h-(--control-h)">{{ l('Make my own copy', 'ساخت نسخهٔ من') }}</Button>
          <Button class="h-(--control-h)">{{ l('Export', 'خروجی') }}<Icon name="down" :size="14" /></Button>
          <button type="button" class="grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]" :aria-label="l('Refresh, full screen and more', 'تازه‌سازی، تمام‌صفحه و موارد دیگر')"><Icon name="more" /></button>
        </template>
      </PageHeader>
    </template>

    <div class="flex flex-col" :class="today ? 'gap-5' : 'gap-4'">
      <template v-if="today">
        <header class="flex items-start justify-between gap-4">
          <div>
            <h1 class="flex items-center gap-2 text-xl font-semibold tracking-tight">{{ l('Security & Risk', 'امنیت و ریسک') }}<Icon name="down" :size="14" /><span class="rounded-full border px-2 py-0.5 text-2xs font-medium text-[var(--c-text-secondary)]">{{ l('Template', 'قالب') }}</span></h1>
            <p class="mt-1 text-sm text-[var(--c-text-secondary)]">{{ l('Risk-signal readiness, evidence quality, the overview per rule, and the rule lists - run on request.', 'آمادگی نشانه‌های ریسک، کیفیت شواهد، نمای کلی هر قاعده و فهرست‌های قاعده‌ها، با اجرای درخواستی.') }}</p>
            <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">{{ l(`A binding is one number + SIM + handset combination (MSISDN + IMSI + IMEI). One subscriber can hold several. Data through ${day}. Refreshed 18:28:13.`, `پیوند ترکیبی از یک شماره، سیم‌کارت و گوشی است (MSISDN + IMSI + IMEI). یک مشترک می‌تواند چند پیوند داشته باشد. داده تا ${day}. تازه‌سازی ۱۸:۲۸:۱۳.`) }}</p>
          </div>
          <div class="flex shrink-0 items-center gap-2"><Button variant="ghost" size="sm">{{ l('Refresh', 'تازه‌سازی') }}</Button><Button size="sm">{{ l('Make my own copy', 'ساخت نسخهٔ من') }}</Button><Button variant="ghost" size="sm">{{ l('Export', 'خروجی') }} ▾</Button><Button variant="ghost" size="sm">{{ l('Full screen', 'تمام‌صفحه') }}</Button><Button variant="ghost" size="sm">⋯</Button></div>
        </header>
        <div class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">{{ l('Range', 'بازه') }}<select class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs text-[var(--c-text)]"><option v-for="r in ranges" :key="r.value" :selected="r.value === range">{{ r.label }}</option></select><span class="text-2xs text-[var(--c-text-muted)]">{{ l('counted back from the latest day in the data, not from today', 'شمارش رو به عقب از آخرین روز داده، نه از امروز') }}</span></div>
      </template>

      <Notice v-else tone="warning">
        {{ l(`Risk figures are as of ${before}: the data has changed since. New ones are worked out while the import worker is idle.`, `ارقام ریسک مربوط به ${before} است و داده پس از آن تغییر کرده است. محاسبهٔ جدید هنگام بیکار بودن پردازشگر ورود انجام می‌شود.`) }}
        <template #action><button type="button" class="h-6 min-w-8 rounded-[var(--radius-sm)] px-1 text-xs font-medium whitespace-nowrap text-[var(--c-accent)] hover:underline" @click="openArticle = { id: 'freshness', part: 'limits' }">{{ l('Why', 'چرا') }}</button></template>
      </Notice>

      <!-- The cards. Today and "a" and "c" are rows; "b" is two columns under the full-width cards. -->
      <div data-first class="grid grid-cols-12" :class="today ? 'items-start gap-5' : 'gap-4'">
        <!-- 1. Overview per rule: first in the proposal, because it is the answer; third today. -->
        <Widget :old="today" :class="today ? 'order-3 col-span-12' : 'order-1 col-span-12'" :title="l('Overview per rule', 'نمای کلی هر قاعده')" :span="before" article="levels" :tip="l('How many each rule lists at its configured threshold, and how strong the evidence is.', 'تعداد موارد هر قاعده در آستانهٔ تنظیم‌شده و قدرت شواهد آن.')">
          <p v-if="today" class="text-xs text-[var(--c-text-muted)]">{{ l(`Entities listed by each rule at its configured threshold, as of ${before}.`, `موارد فهرست‌شدهٔ هر قاعده در آستانهٔ تنظیم‌شده، تا ${before}.`) }}</p>
          <p v-if="today && !loading" class="my-3 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p>
          <div v-if="loading" aria-busy="true"><div v-for="i in today ? 3 : 8" :key="i" class="flex items-center" :class="today ? 'h-6' : 'h-10'"><span class="h-3 w-full animate-shimmer rounded-full bg-[var(--c-surface-sunken)]" /></div><div v-if="!today" class="h-6" /></div>
          <table v-else class="w-full text-sm" :class="today ? 'text-xs' : ''">
            <thead class="text-xs text-[var(--c-text-secondary)]"><tr><th :class="th">{{ l('Rule', 'قاعده') }}</th><th :class="[th, 'text-end!']">{{ l('Listed', 'در فهرست') }}</th><th :class="[th, 'ps-8!']">{{ l('Level', 'سطح') }}</th><th :class="[th, 'text-end!']">{{ l('Data quality (not risk)', 'کیفیت داده (بدون ریسک)') }}</th></tr></thead>
            <tbody class="divide-y border-t"><tr v-for="r in rules" :key="r.rule" :class="today ? '' : 'hover:bg-[var(--c-surface-hover)]'"><td :class="td"><a v-if="!today" href="#" class="inline-flex h-6 items-center text-[var(--c-accent)] hover:underline" @click.prevent>{{ r.title }}</a><template v-else>{{ r.title }}</template></td><td :class="[td, 'tabular text-end font-semibold']">{{ n(r.listed) }}</td><td :class="[td, 'ps-8!']"><RiskLevelBadge :level="r.held ? 'Anomaly' : r.level" :capped="r.held" compact /></td><td :class="[td, 'tabular text-end text-[var(--c-text-secondary)]']">{{ n(r.defects) }}</td></tr></tbody>
          </table>
          <template #footer><span>{{ l('Observed, not proven.', 'مشاهده‌شده، نه اثبات‌شده.') }} <a href="#" class="inline-flex h-6 items-center text-[var(--c-accent)] hover:underline" @click.prevent>{{ l('Open the lists', 'باز کردن فهرست‌ها') }}</a></span></template>
        </Widget>

        <!-- 2. Readiness -->
        <Widget :old="today" :height="259" :class="today ? 'order-1 col-span-12' : ['order-2', half]" :title="l('Risk signals: readiness', 'نشانه‌های ریسک: آمادگی')" :span="today ? 'x' : undefined" article="risk" part="limits" :tip="l('The highest level each rule can reach now, and which faults in the daily files hold it down.', 'بالاترین سطحی که هر قاعده اکنون می‌تواند به آن برسد و نقص‌هایی که آن را پایین نگه می‌دارد.')">
          <template v-if="today"><div class="flex gap-2"><span v-for="chip in [l(`Data through ${day}`, `داده تا ${day}`), l(`Risk as of ${before} (stale)`, `ریسک تا ${before} (قدیمی)`), l('Rules 0a1b2c3d', 'قواعد 0a1b2c3d')]" :key="chip" class="rounded-full border px-2.5 py-0.5 text-xs text-[var(--c-text-secondary)]">{{ chip }}</span></div><p v-if="!loading" class="my-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p></template>
          <div v-if="loading" aria-busy="true"><div v-for="i in today ? 3 : FIRST + 1" :key="i" class="flex items-center" :class="today || i === 1 ? 'h-6' : 'h-12'"><span class="h-3 w-full animate-shimmer rounded-full bg-[var(--c-surface-sunken)]" /></div></div>
          <table v-else class="w-full" :class="today ? 'text-xs' : 'text-sm'">
            <thead class="text-xs text-[var(--c-text-secondary)]"><tr><th :class="th">{{ l('Rule', 'قاعده') }}</th><th v-if="today" :class="th">{{ l('Window', 'بازه') }}</th><th :class="[th, 'text-end!']">{{ l('More than', 'بیش از') }}</th><th :class="[th, 'ps-5!']">{{ l('At most', 'حداکثر') }}</th><th v-if="today" :class="th">{{ l('Held at anomaly by', 'علت توقف در ناهنجاری') }}</th></tr></thead>
            <tbody class="divide-y border-t"><tr v-for="r in shown('ready', rules)" :key="r.rule"><td :class="[td, today ? '' : 'h-12!']"><span class="line-clamp-1">{{ r.title }}</span><span v-if="!today" class="line-clamp-1 text-xs text-[var(--c-text-secondary)]">{{ r.why }}</span></td><td v-if="today" :class="[td, 'tabular']">{{ r.window }}</td><td :class="[td, 'tabular text-end']">{{ n(r.more) }}</td><td :class="[td, 'ps-5!']"><RiskLevelBadge :level="r.most" compact /></td><td v-if="today" :class="[td, 'text-[var(--c-text-secondary)]']">{{ r.held ? l('shifted IMEIs, SIMs with several numbers', 'IMEIهای جابه‌جاشده، سیم‌کارت‌های چندشماره‌ای') : '-' }}</td></tr></tbody>
          </table>
          <template #footer><button v-if="!today && stage.v !== 'c'" type="button" class="-mx-1 flex h-7 items-center gap-1 rounded-[var(--radius-sm)] px-1 font-medium text-[var(--c-accent)] hover:underline" :aria-expanded="!!open['ready']" @click="open['ready'] = !open['ready']">{{ open['ready'] ? l('Show the first 5', 'نمایش ۵ مورد اول') : l(`Show all ${rules.length}`, `نمایش هر ${n(rules.length)} مورد`) }}</button><span v-else>{{ l('Observed, not proven: a level states how strong the evidence is, never that anyone did anything.', 'مشاهده‌شده، نه اثبات‌شده: سطح، قدرت شواهد را نشان می‌دهد و عملی را به کسی نسبت نمی‌دهد.') }}</span></template>
        </Widget>

        <!-- 3. Evidence quality -->
        <Widget :old="today" :height="259" :class="today ? 'order-2 col-span-12' : ['order-3', half]" :title="l('Evidence quality', 'کیفیت شواهد')" :span="today ? 'x' : undefined" article="risk" part="how" :tip="l('Listed on clean evidence, against listed only through rows that match a known fault in the daily files.', 'موارد متکی بر شواهد پاک در برابر مواردی که فقط به سبب نقص شناخته‌شدهٔ فایل‌ها در فهرست آمده‌اند.')" :failed="stage.state === 'error'">
          <template v-if="today"><p class="text-xs text-[var(--c-text-muted)]">{{ l(`Over the threshold on clean evidence, against over it only through feed defects, as of ${before}.`, `بالاتر از آستانه با شواهد پاک، در برابر موارد ناشی از نقص ورودی، تا ${before}.`) }}</p><p v-if="!loading" class="my-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p></template>
          <div v-if="loading" aria-busy="true"><div v-for="i in today ? 3 : FIRST + 1" :key="i" class="flex items-center" :class="today || i === 1 ? 'h-6' : 'h-12'"><span class="h-3 w-full animate-shimmer rounded-full bg-[var(--c-surface-sunken)]" /></div></div>
          <table v-else class="w-full" :class="today ? 'text-xs' : 'text-sm'">
            <thead class="text-xs text-[var(--c-text-secondary)]"><tr><th :class="th">{{ l('Rule', 'قاعده') }}</th><th :class="[th, 'text-end!']">{{ l('Clean', 'پاک') }}</th><th :class="[th, 'text-end!']">{{ l('Defects only', 'فقط نقص') }}</th><th :class="[th, 'text-end!']">{{ l('Set aside', 'کنارگذاشته') }}</th><th v-if="today" :class="[th, 'ps-5!']">{{ l('Flagged days in the window', 'روزهای علامت‌خوردهٔ بازه') }}</th></tr></thead>
            <tbody class="divide-y border-t"><tr v-for="r in shown('clean', rules)" :key="r.rule"><td :class="[td, today ? '' : 'h-12!']"><span class="line-clamp-1">{{ r.title }}</span><span v-if="!today" class="tabular line-clamp-1 text-xs text-[var(--c-text-secondary)]">{{ r.flagged ? l(`${r.flagged} of ${r.span} days flagged`, `${n(r.flagged)} روز از ${n(r.span)} روز علامت‌خورده`) : l('All time', 'همهٔ زمان‌ها') }}</span></td><td :class="[td, 'tabular text-end']">{{ n(r.listed) }}</td><td :class="[td, 'tabular text-end']">{{ n(r.defects) }}</td><td :class="[td, 'tabular text-end']">{{ percent(r.aside) }}</td><td v-if="today" :class="[td, 'ps-5!']">{{ n(r.flagged) }}</td></tr></tbody>
          </table>
          <template #footer><button v-if="!today && stage.v !== 'c'" type="button" class="-mx-1 flex h-7 items-center gap-1 rounded-[var(--radius-sm)] px-1 font-medium text-[var(--c-accent)] hover:underline" :aria-expanded="!!open['clean']" @click="open['clean'] = !open['clean']">{{ open['clean'] ? l('Show the first 5', 'نمایش ۵ مورد اول') : l(`Show all ${rules.length}`, `نمایش هر ${n(rules.length)} مورد`) }}</button><span v-else>{{ l('Feed defects only: entities that cross the threshold only through rows matching known feed defects. They are listed under data quality, not as risk.', 'فقط نقص ورودی: مواردی که تنها به سبب ردیف‌های ناقص از آستانه گذشته‌اند. این موارد در کیفیت داده می‌آیند، نه ریسک.') }}</span></template>
        </Widget>

        <!-- 4. SIM-change evidence -->
        <Widget :old="today" class="order-4 col-span-12" :title="l('SIM-change evidence', 'شواهد تعویض سیم‌کارت')" article="risk" part="how" :tip="l('Numbers whose SIM changed, by day. Grey: set aside because the file listed one SIM under several numbers. Shaded days were flagged.', 'شماره‌هایی که سیم‌کارتشان عوض شده، به تفکیک روز. خاکستری: کنارگذاشته به سبب ثبت یک سیم‌کارت برای چند شماره. روزهای سایه‌دار علامت خورده‌اند.')">
          <template v-if="today"><p class="text-xs text-[var(--c-text-muted)]">{{ l('Numbers whose SIM changed, by day: counted, and set aside because the feed listed one of their SIMs under several numbers. Shaded days were flagged by the feed-quality monitor.', 'شماره‌های دارای تعویض سیم‌کارت به تفکیک روز، شامل موارد شمرده‌شده و کنارگذاشته. روزهای علامت‌خورده سایه دارند.') }}</p><p v-if="!loading" class="my-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p></template>
          <div v-if="stage.state === 'empty'" class="flex h-56 flex-col items-center justify-center gap-2 text-center"><p class="text-sm font-medium">{{ l('No SIM changes in this range', 'در این بازه تعویض سیم‌کارتی نیست') }}</p><p class="text-sm text-[var(--c-text-secondary)]">{{ l('The last one was on Nov 2.', 'آخرین مورد ۱۱ آبان بوده است.') }}</p><Button size="sm" @click="((range = '180'), (stage.state = 'ready'))">{{ l('Show the last 180 days', 'نمایش ۱۸۰ روز آخر') }}</Button></div>
          <template v-else>
            <p class="mb-2 flex justify-end gap-4 text-xs text-[var(--c-text-secondary)]"><span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-[2px] bg-[var(--c-accent)]" />{{ l('Counted', 'شمرده‌شده') }}</span><span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-[2px] bg-[var(--viz-null)]" />{{ l('Set aside as feed defects', 'کنارگذاشته به سبب نقص ورودی') }}</span></p>
            <div class="relative flex items-end gap-[3px] border-b" :class="[today ? 'h-32' : 'h-44', loading ? 'animate-shimmer' : '']" role="img" :aria-label="l('Numbers whose SIM changed, by day', 'شماره‌های دارای تعویض سیم‌کارت به تفکیک روز')">
              <span class="absolute inset-y-0 end-0 w-[53%] bg-[var(--c-warning-subtle)] opacity-60" />
              <span v-for="(d, i) in days" :key="i" class="relative flex flex-1 flex-col justify-end overflow-hidden rounded-t-[1px]" :class="loading ? 'bg-[var(--c-surface-sunken)]' : 'bg-[var(--viz-null)]'" :style="{ height: `${d.all}%` }"><span v-if="!loading" class="bg-[var(--c-accent)]" :style="{ height: `${(d.counted / d.all) * 100}%` }" /></span>
            </div>
            <p class="tabular mt-1.5 flex justify-between text-xs text-[var(--c-text-muted)]"><span v-for="d in ['2026-09-14', '2026-10-05', '2026-10-26', '2026-11-16', '2026-12-09']" :key="d">{{ today && !persian ? d : calendarOf(stage.lang).read(d) }}</span></p>
          </template>
        </Widget>

        <!-- 5 to 8. Two pairs. "b" stacks each pair in a column, so nothing waits for its neighbour. -->
        <div :class="stage.v === 'b' ? 'order-5 col-span-6 flex flex-col gap-4' : 'contents'">
          <Widget :old="today" :height="340" :class="today ? 'order-5 col-span-6' : stage.v === 'b' ? '' : ['order-5', half]" :title="l('SIMs per handset: distribution', 'سیم‌کارت به ازای گوشی: توزیع')" :span="l(`30 days to ${before}`, `۳۰ روز تا ${before}`)" article="threshold" :tip="l('Every handset by how many SIMs were added to it. Counts under 6 are not stored. The shaded part is what the list holds.', 'همهٔ گوشی‌ها بر اساس تعداد سیم‌کارت اضافه‌شده. مقادیر کمتر از ۶ ذخیره نمی‌شوند. بخش سایه‌دار همان فهرست است.')">
            <template v-if="today"><p class="text-xs text-[var(--c-text-muted)]">{{ l(`SIMs added to one IMEI, 30 days: every stored entity by its count, as of ${before}; values under 6 are not stored.`, `سیم‌کارت‌های اضافه‌شده به یک IMEI در ۳۰ روز: همهٔ موارد ذخیره‌شده بر اساس تعداد، تا ${before}. مقادیر کمتر از ۶ ذخیره نمی‌شوند.`) }}</p><p v-if="!loading" class="my-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p></template>
            <p class="mb-2 flex flex-wrap justify-end gap-x-4 text-xs text-[var(--c-text-secondary)]"><span class="me-auto">{{ l('handsets, log scale', 'گوشی، مقیاس لگاریتمی') }}</span><span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-[2px] bg-[var(--viz-null)]" />{{ l('Before screens', 'پیش از غربالگری') }}</span><span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-[2px] bg-[var(--c-accent)]" />{{ l('Clean', 'پاک') }}</span></p>
            <div class="relative flex items-end gap-1.5 border-b" :class="[today ? 'h-40 shrink-0' : 'min-h-52 flex-1', loading ? 'animate-shimmer' : '']" role="img" :aria-label="l('Handsets by the number of SIMs added to them', 'گوشی‌ها بر اساس تعداد سیم‌کارت اضافه‌شده')">
              <span class="absolute inset-y-0 end-0 w-[37.5%] bg-[var(--c-accent-subtle)] opacity-60" /><span class="absolute end-2 top-1 text-xs text-[var(--c-text-secondary)]">{{ l('listed: more than 283', 'فهرست: بیش از ۲۸۳') }}</span>
              <span v-for="(b, i) in buckets" :key="i" class="relative flex h-full flex-1 items-end gap-px"><span class="flex-1 rounded-t-[1px]" :class="loading ? 'bg-[var(--c-surface-sunken)]' : 'bg-[var(--viz-null)]'" :style="{ height: `${b.before}%` }" /><span class="flex-1 rounded-t-[1px]" :class="loading ? 'bg-[var(--c-surface-sunken)]' : 'bg-[var(--c-accent)]'" :style="{ height: `${b.clean}%` }" /></span>
            </div>
            <p class="tabular mt-1.5 flex justify-between text-xs text-[var(--c-text-muted)]"><span v-for="x in [6, 24, 96, 283, 900]" :key="x">{{ n(x) }}</span></p>
          </Widget>
          <Widget v-if="stage.v === 'b'" :title="lists[0]!.title" :span="l(`30 days to ${before}`, `۳۰ روز تا ${before}`)" article="threshold"><div class="flex items-center gap-3 text-sm"><span class="flex-1">{{ l('More than', 'بیش از') }} <b class="tabular">{{ n(188) }}</b></span><Button class="h-(--control-h)">{{ l('Run', 'اجرا') }}</Button></div><p class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ l('Lists identifiers, so each run is recorded in the audit trail.', 'این فهرست شناسه دارد و هر اجرا در گزارش ممیزی ثبت می‌شود.') }}</p></Widget>
        </div>
        <div :class="stage.v === 'b' ? 'order-6 col-span-6 flex flex-col gap-4' : 'contents'">
          <Widget :old="today" :class="today ? 'order-6 col-span-6' : stage.v === 'b' ? '' : ['order-6', half]" :title="l('Handsets per SIM: device types', 'گوشی به ازای سیم‌کارت: نوع دستگاه')" :span="l(`30 days to ${before}`, `۳۰ روز تا ${before}`)" article="threshold" :tip="l('What the list is made of: the type of each SIM’s most frequent handset model.', 'ترکیب فهرست: نوع پرتکرارترین مدل گوشی هر سیم‌کارت.')">
            <template v-if="today"><p class="text-xs text-[var(--c-text-muted)]">{{ l('IMEIs one SIM was added to, 30 days: listed at the configured threshold, by device type of the most frequent TAC in 20 days.', 'IMEIهایی که یک سیم‌کارت به آن‌ها اضافه شده در ۳۰ روز، بر اساس نوع دستگاه پرتکرارترین TAC در ۲۰ روز.') }}</p><p v-if="!loading" class="my-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p></template>
            <div v-if="loading" aria-busy="true"><div v-for="i in today ? 3 : 7" :key="i" class="flex items-center" :class="today || i === 1 ? 'h-6' : 'h-9'"><span class="h-3 w-full animate-shimmer rounded-full bg-[var(--c-surface-sunken)]" /></div></div>
            <table v-else class="w-full text-sm">
              <thead class="text-xs text-[var(--c-text-secondary)]"><tr><th class="pb-2 text-start font-medium">{{ l('Device type', 'نوع دستگاه') }}</th><th class="pb-2 text-end font-medium">{{ l('SIMs', 'سیم‌کارت') }}</th><th class="w-20 pb-2 text-end font-medium">{{ l('Share', 'سهم') }}</th></tr></thead>
              <tbody class="divide-y border-t"><tr v-for="x in shown('types', TYPES, stage.v === 'b' ? 10 : 6)" :key="x.name" class="h-9"><td class="relative"><span class="absolute inset-y-1 start-0 rounded-[2px] bg-[var(--c-accent-subtle)]" :style="{ width: `${(x.count / most) * 100}%` }" /><bdi class="relative ps-2">{{ x.name }}</bdi></td><td class="tabular text-end">{{ n(x.count) }}</td><td class="tabular text-end text-[var(--c-text-secondary)]">{{ percent((x.count / total) * 100) }}</td></tr></tbody>
            </table>
            <template v-if="stage.v === 'a'" #footer><button type="button" class="-mx-1 flex h-7 items-center rounded-[var(--radius-sm)] px-1 font-medium text-[var(--c-accent)] hover:underline" :aria-expanded="!!open['types']" @click="open['types'] = !open['types']">{{ open['types'] ? l('Show the first 6', 'نمایش ۶ مورد اول') : l('Show all 10', 'نمایش هر ۱۰ مورد') }}</button></template>
          </Widget>
          <Widget v-if="stage.v === 'b'" :title="lists[1]!.title" :span="l(`30 days to ${before}`, `۳۰ روز تا ${before}`)" article="threshold"><div class="flex items-center gap-3 text-sm"><span class="flex-1">{{ l('More than', 'بیش از') }} <b class="tabular">{{ n(283) }}</b></span><Button class="h-(--control-h)">{{ l('Run', 'اجرا') }}</Button></div><p class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ l('Lists identifiers, so each run is recorded in the audit trail.', 'این فهرست شناسه دارد و هر اجرا در گزارش ممیزی ثبت می‌شود.') }}</p></Widget>
        </div>

        <template v-if="stage.v !== 'b'">
          <Widget v-for="(list, i) in lists" :key="list.id" :old="today" :height="380" :class="today ? 'order-7 col-span-12' : [i ? 'order-8' : 'order-7', half]" :title="list.title" :span="l(`30 days to ${before}`, `۳۰ روز تا ${before}`)" article="threshold">
            <template v-if="today">
              <p v-if="!loading" class="mb-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs">{{ stale }}</p>
              <div class="flex items-center justify-between text-xs"><span><b>{{ list.rule.title }}</b>: {{ l('more than', 'بیش از') }} {{ n(list.rule.more) }} {{ l('(configured).', '(تنظیم‌شده).') }}</span><Button size="sm">{{ l('Run', 'اجرا') }}</Button></div>
              <p class="mt-5 text-center text-xs text-[var(--c-text-muted)]">{{ l('Lists identifiers, so it runs only when you press Run. Each run is audited.', 'این فهرست شناسه دارد و فقط با زدن اجرا ساخته می‌شود. هر اجرا ممیزی می‌شود.') }}</p>
            </template>
            <template v-else>
              <div class="flex items-center gap-3 text-sm"><span class="min-w-0 flex-1">{{ l('More than', 'بیش از') }} <b class="tabular">{{ n(list.rule.more) }}</b></span><Button class="h-(--control-h)" @click="ran[list.id] = !ran[list.id]">{{ ran[list.id] ? l('Run again', 'اجرای دوباره') : l('Run', 'اجرا') }}</Button></div>
              <table v-if="ran[list.id]" class="mt-2 w-full text-sm"><tbody class="divide-y border-y"><tr v-for="k in 5" :key="k" class="h-9"><td><bdi dir="ltr" class="tabular">35000000 00000{{ k }}</bdi></td><td class="tabular text-end">{{ n(list.rule.more + 41 - k * 6) }}</td></tr></tbody></table>
              <p class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ ran[list.id] ? l(`The first 5 of ${list.rule.listed}.`, `۵ مورد اول از ${n(list.rule.listed)}.`) : l('Lists identifiers, so each run is recorded in the audit trail.', 'این فهرست شناسه دارد و هر اجرا در گزارش ممیزی ثبت می‌شود.') }}</p>
            </template>
          </Widget>
        </template>
      </div>
    </div>
  </Frame>
</template>
