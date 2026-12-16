<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Modal from '@/design-system/Modal.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import Toggle from '@/design-system/Toggle.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { calendarOf, TODAY } from '../calendars'
import Check from '../parts/Check.vue'
import DateInput from '../parts/DateInput.vue'
import Field from '../parts/Field.vue'
import Frame from '../parts/Frame.vue'
import HelpTip from '../parts/HelpTip.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PageHeader from '../parts/PageHeader.vue'
import Pill from '../parts/Pill.vue'
import Search from '../parts/Search.vue'
import Select from '../parts/Select.vue'
import Tabs from '../parts/Tabs.vue'
import { l, n, stage } from '../useStage'

/**
 * Proposal 9: the shared parts, each in every state it can be in. "today" lines up the class lists the code really has
 * now, one of each, so what a single recipe replaces can be seen and not only counted.
 *
 * The dialog is there for the one thing a page cannot show: a list of days and a help card that open over a dialog, and an
 * Escape that closes the innermost of them.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')

// Copied from the templates of frontend/src/features (counts: docs/design/inventory.md).
const base = 'rounded-[var(--radius-md)] border bg-[var(--c-surface)]'
const oldSelects = ['px-2 py-1 text-xs', 'h-7 px-2 text-xs', 'px-2 py-1.5 text-xs', 'h-8 px-2 text-sm', 'px-2 py-1.5', 'px-2.5 py-1.5 text-sm', 'h-9 px-2 text-sm', 'px-3 py-2']
const oldInputs = ['px-2 py-1 text-xs', 'px-2 py-1 text-sm', 'px-2.5 py-1.5 text-xs', 'px-2.5 py-1.5 text-sm', 'px-3 py-2 text-sm', 'px-2.5 py-1.5 text-lg']
const oldHeads = ['text-2xl font-semibold tracking-tight', 'text-xl font-semibold tracking-tight', 'text-lg font-semibold tracking-tight', 'text-lg font-semibold', 'text-sm font-semibold', 'text-xs font-semibold tracking-wide uppercase', 'text-2xs font-semibold tracking-wide uppercase', 'text-2xs font-medium tracking-wide uppercase']
const oldCells = ['px-2 py-1', 'px-2 py-1.5', 'px-3 py-1.5', 'px-3 py-2', 'px-4 py-1.5', 'px-4 py-2', 'px-4 py-2.5', 'px-4 py-3']
const oldPills = ['px-1.5 py-0.5 text-2xs', 'px-2 py-0.5 text-2xs', 'px-2 py-0.5 text-xs', 'px-2.5 py-0.5 text-xs', 'px-2.5 py-1 text-xs', 'px-3 py-1 text-xs']
const oldNotices = ['px-3 py-2 text-xs', 'px-3 py-2 text-sm', 'px-4 py-3 text-sm', 'px-4 py-2.5 text-xs']

const states = computed(() => [
  ['', l('At rest', 'عادی')],
  ['hover', l('Pointer over', 'زیر نشانگر')],
  ['focus', l('Keyboard focus', 'فوکوس صفحه‌کلید')],
] as Array<['' | 'hover' | 'focus', string]>)
const options = computed(() => ['Samsung', 'Xiaomi', 'Nokia'].map((v) => ({ value: v, label: v })))
const vendor = ref('Samsung')
const words = ref('')
const found = ref('Galaxy')
const day = ref(TODAY)
const on = ref(true)
const off = ref(false)
const tab = ref('one')
const tabs = computed(() => [{ id: 'one', label: l('Overview', 'نمای کلی') }, { id: 'two', label: l('Operational logs', 'لاگ‌های عملیاتی') }, { id: 'three', label: l('Audit log', 'گزارش ممیزی'), count: n(12) }, { id: 'four', label: l('No data yet', 'بدون داده'), quiet: true }])
const piece = ref('details')
const pieces = computed(() => [{ id: 'details', label: l('Details', 'جزئیات') }, { id: 'relations', label: l('Relationships', 'ارتباط‌ها') }, { id: 'history', label: l('History', 'تاریخچه') }])
const dialog = ref(false)
const from = ref(TODAY)
const unit = ref('bindings')
const units = computed(() => [{ value: 'bindings', label: l('Bindings', 'پیوند') }, { value: 'handsets', label: l('Handsets', 'گوشی') }])
const densities = computed(() => [[l('Compact', 'فشرده'), '1.75rem'], [l('Normal', 'معمولی'), '2rem'], [l('Comfortable', 'راحت'), '2.25rem']] as Array<[string, string]>)
const type = computed(() => [
  ['text-lg font-semibold tracking-tight', l('Page title', 'عنوان صفحه'), '18 / 600'],
  ['text-sm font-semibold', l('Card and section title', 'عنوان کارت و بخش'), '14 / 600'],
  ['text-sm', l('Text, values and table cells', 'متن، مقدار و خانهٔ جدول'), '14 / 400'],
  ['text-xs font-medium text-[var(--c-text-secondary)]', l('Labels and column heads', 'برچسب و سرستون'), '12 / 500'],
  ['text-xs text-[var(--c-text-secondary)]', l('Second lines, hints, footers', 'خط دوم، راهنما و پانویس'), '12 / 400'],
  ['text-2xs', l('Counts on tabs, axis labels: nothing that must be read', 'شمارهٔ زبانه و محور نمودار: نه چیزی که باید خوانده شود'), '11 / 400'],
])
const played = ref(false)
const motions = computed(() => [
  [l('Press', 'فشردن دکمه'), l('The click was felt', 'کلیک دریافت شد'), 120],
  [l('Menu, calendar, help tip', 'منو، تقویم، راهنما'), l('It grows from what opened it', 'از همان دکمه باز می‌شود'), 150],
  [l('Tab underline, side panel', 'خط زیر زبانه، پنل کناری'), l('Which tab, and from which side', 'کدام زبانه و از کدام سمت'), 200],
] as Array<[string, string, number]>)
const rowStates = computed(() => [['', l('At rest', 'عادی')], ['bg-[var(--c-surface-hover)]', l('Pointer over', 'زیر نشانگر')], ['bg-[var(--c-accent-subtle)]', l('Chosen', 'انتخاب‌شده')]] as Array<[string, string]>)
const card = 'rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-5'
const heading = 'flex items-center gap-1.5 text-sm font-semibold'
const small = 'text-xs text-[var(--c-text-secondary)]'
</script>

<template>
  <!-- ============ What the code has today ============ -->
  <Frame v-if="today" current="settings" bar :crumbs="[l('Shared parts', 'اجزای مشترک')]">
    <div data-first class="flex flex-col gap-4">
      <section :class="card"><h2 :class="heading">{{ l('Choosing one: 47 lists in 19 files, 12 recipes', 'انتخاب یک مورد: ۴۷ فهرست در ۱۹ فایل، ۱۲ شیوه') }}</h2><div class="mt-4 flex items-end gap-3"><select v-for="c in oldSelects" :key="c" :class="[base, c]"><option>Samsung</option></select></div></section>
      <section :class="card"><h2 :class="heading">{{ l('Typing: 58 fields in 39 files, 16 recipes', 'نوشتن: ۵۸ فیلد در ۳۹ فایل، ۱۶ شیوه') }}</h2><div class="mt-4 flex items-end gap-3"><input v-for="c in oldInputs" :key="c" :class="[base, c, 'w-36']" value="Galaxy" /></div></section>
      <section :class="card"><h2 :class="heading">{{ l('A label and its field: 0, 4, 5.5 or 6 px apart', 'برچسب و فیلد: با فاصلهٔ ۰، ۴، ۵٫۵ یا ۶ پیکسل') }}</h2><div class="mt-4 flex items-start gap-6"><label v-for="g in ['0px', '4px', '5.5px', '6px']" :key="g" class="flex flex-col text-xs text-[var(--c-text-secondary)]" :style="{ gap: g }">{{ l('Severity', 'شدت') }}<select :class="[base, 'w-40 px-2 py-1.5 text-sm text-[var(--c-text)]']"><option>{{ l('All', 'همه') }}</option></select></label></div></section>
      <div class="grid grid-cols-2 gap-4">
        <section :class="card"><h2 :class="heading">{{ l('Headings: 17 recipes over four levels', 'عنوان‌ها: ۱۷ شیوه در چهار سطح') }}</h2><p v-for="c in oldHeads" :key="c" class="mt-2" :class="c">{{ l('Data quality', 'کیفیت داده') }}</p></section>
        <section :class="card"><h2 :class="heading">{{ l('Table cells: 12 paddings', 'خانهٔ جدول: ۱۲ فاصله') }}</h2><div class="mt-3 grid grid-cols-2 gap-x-6"><div v-for="c in oldCells" :key="c" class="border-b text-sm" :class="c"><span class="flex justify-between">Nokia 105<span class="tabular">{{ n(184_000) }}</span></span></div></div></section>
        <section :class="card"><h2 :class="heading">{{ l('Status: 26 pills in 19 files', 'وضعیت: ۲۶ برچسب در ۱۹ فایل') }}</h2><div class="mt-4 flex flex-wrap items-end gap-3"><span v-for="c in oldPills" :key="c" class="rounded-full bg-[var(--c-success-subtle)] font-medium text-[var(--c-success-text)]" :class="c">{{ l('Active', 'فعال') }}</span></div></section>
        <section :class="card"><h2 :class="heading">{{ l('Warnings: 14 boxes in 13 files', 'هشدارها: ۱۴ کادر در ۱۳ فایل') }}</h2><p v-for="c in oldNotices" :key="c" class="mt-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)]" :class="c">{{ l('The data has changed since these measures were computed.', 'داده‌ها پس از محاسبهٔ این سنجه‌ها تغییر کرده‌اند.') }}</p></section>
      </div>
    </div>
  </Frame>

  <!-- ============ One of each ============ -->
  <Frame v-else current="settings">
    <template #header><PageHeader :title="l('Shared parts', 'اجزای مشترک')" /></template>
    <div data-first class="grid grid-cols-12 gap-5">
      <section :class="card" class="col-span-12"><h2 :class="heading">{{ l('Fields', 'فیلدها') }}</h2>
        <div class="mt-4 grid grid-cols-4 gap-x-5 gap-y-5">
          <template v-for="[state, name] in states" :key="name">
            <div :data-show="state || undefined"><Field v-slot="{ id }" :label="`${l('Vendor', 'سازنده')} · ${name}`"><Select :id="id" v-model="vendor" :options="options" /></Field></div>
          </template>
          <Field v-slot="{ id }" :label="`${l('Vendor', 'سازنده')} · ${l('Unavailable', 'غیرفعال')}`" :hint="l('Choose a device type first', 'ابتدا نوع دستگاه را انتخاب کنید')"><Select :id="id" v-model="vendor" :options="options" disabled /></Field>
          <template v-for="[state, name] in states" :key="`s-${name}`">
            <div :data-show="state || undefined"><Field v-slot="{ id }" :label="`${l('Search', 'جست‌وجو')} · ${name}`"><Search :id="id" v-model="words" :placeholder="l('Model, brand or TAC', 'مدل، برند یا TAC')" /></Field></div>
          </template>
          <Field v-slot="{ id }" :label="`${l('Search', 'جست‌وجو')} · ${l('Filled', 'پرشده')}`"><Search :id="id" v-model="found" /></Field>
          <Field v-slot="{ id }" :label="l('Threshold', 'آستانه')" :hint="l('The configured value is 283', 'مقدار تنظیم‌شده ۲۸۳ است')"><input :id="id" class="control tabular" :value="n(283)" /></Field>
          <Field v-slot="{ id, described, invalid }" :label="`${l('Threshold', 'آستانه')} · ${l('Error', 'خطا')}`" :error="l('Counts under 6 are not stored', 'مقادیر کمتر از ۶ ذخیره نمی‌شوند')"><input :id="id" class="control tabular" :value="n(3)" :aria-describedby="described" :aria-invalid="invalid" /></Field>
          <Field v-slot="{ id }" :label="l('Date', 'تاریخ')"><DateInput :id="id" v-model="day" :max="TODAY" /></Field>
          <Field :label="l('Type of change', 'نوع تغییر')"><Check v-model="on" :label="l('Only failed', 'فقط ناموفق')" /></Field>
        </div>
      </section>

      <section :class="card" class="col-span-7"><h2 :class="heading">{{ l('Buttons', 'دکمه‌ها') }}</h2>
        <table class="mt-3 text-sm"><thead><tr :class="small"><th /><th class="pe-5 pb-2 text-start font-medium">{{ l('At rest', 'عادی') }}</th><th class="pe-5 pb-2 text-start font-medium">{{ l('Keyboard focus', 'فوکوس صفحه‌کلید') }}</th><th class="pe-5 pb-2 text-start font-medium">{{ l('Working', 'در حال اجرا') }}</th><th class="pb-2 text-start font-medium">{{ l('Unavailable', 'غیرفعال') }}</th></tr></thead>
          <tbody><tr v-for="[variant, name, text] in ([['primary', l('One to a page', 'یکی در هر صفحه'), l('Save', 'ذخیره')], ['secondary', l('Everything else', 'بقیهٔ کارها'), t('dashboard.page.export')], ['ghost', l('Beside another', 'کنار دکمهٔ دیگر'), l('Cancel', 'انصراف')], ['danger', l('Cannot be undone', 'بازگشت‌ناپذیر'), l('Delete', 'حذف')]] as Array<['primary' | 'secondary' | 'ghost' | 'danger', string, string]>)" :key="variant"><td class="py-2 pe-6" :class="small">{{ name }}</td><td class="py-2 pe-5"><Button :variant="variant" class="h-(--control-h)">{{ text }}</Button></td><td class="py-2 pe-5"><Button :variant="variant" class="h-(--control-h)" data-show="focus">{{ text }}</Button></td><td class="py-2 pe-5"><Button :variant="variant" class="h-(--control-h)" pending>{{ text }}</Button></td><td class="py-2"><Button :variant="variant" class="h-(--control-h)" disabled>{{ text }}</Button></td></tr></tbody></table>
        <p class="mt-3" :class="small">{{ l('Pointer over and pressed: try them. Pressing moves a button 3% in 120 ms, and not at all with reduced motion.', 'حالت نشانگر و فشردن را امتحان کنید. دکمه هنگام فشردن در ۱۲۰ میلی‌ثانیه ۳٪ کوچک می‌شود و با حرکت کاهش‌یافته ثابت می‌ماند.') }}</p>
      </section>

      <section :class="card" class="col-span-5"><h2 :class="heading">{{ l('Moving and choosing', 'جابه‌جایی و انتخاب') }}</h2>
        <p class="mt-3" :class="small">{{ l('Tabs: the parts of a page. Each is a link with an address.', 'زبانه: بخش‌های یک صفحه. هر زبانه پیوندی با نشانی خود است.') }}</p><Tabs v-model="tab" class="border-b" :tabs="tabs" :label="l('Example', 'نمونه')" />
        <p class="mt-5" :class="small">{{ l('The same without an address, where an identifier would stand in it: Simple Explorer. The arrow keys move along it.', 'همان زبانه‌ها بدون نشانی، جایی که شناسه در نشانی می‌آید: کاوشگر ساده. کلیدهای جهت بین آن‌ها حرکت می‌کنند.') }}</p><Tabs v-model="piece" local class="border-b" :tabs="pieces" :label="l('One result', 'یک نتیجه')" />
        <p class="mt-5" :class="small">{{ l('Segments: the same data, seen another way.', 'دکمهٔ بخش‌بندی: همان داده از زاویه‌ای دیگر.') }}</p><SegmentedControl v-model="unit" class="mt-2 [&_button]:h-[calc(var(--control-h)-2px)]" :options="units" :label="l('Unit', 'واحد')" />
        <div class="mt-5 flex flex-wrap items-center gap-x-6"><Check v-model="on" :label="l('Only failed', 'فقط ناموفق')" /><Check v-model="off" :label="l('Show hidden', 'نمایش پنهان‌ها')" /><Check v-model="off" disabled :label="l('Unavailable', 'غیرفعال')" /><Toggle v-model="on" :label="l('Live', 'زنده')" /></div>
      </section>

      <section :class="card" class="col-span-5"><h2 :class="heading">{{ l('Status', 'وضعیت') }}</h2>
        <div class="mt-4 flex flex-wrap gap-2"><Pill>{{ l('Superseded', 'جایگزین‌شده') }}</Pill><Pill tone="success">{{ l('Active', 'فعال') }}</Pill><Pill tone="accent">{{ l('Running', 'در حال اجرا') }}</Pill><Pill tone="warning">{{ l('Late', 'دیررس') }}</Pill><Pill tone="danger">{{ l('Failed', 'ناموفق') }}</Pill></div>
        <p class="mt-4" :class="small">{{ l('Evidence levels keep their own colours: none of them is red, because none is a finding.', 'سطح شواهد رنگ خود را دارد و هیچ‌کدام قرمز نیست، چون هیچ‌کدام حکم نیست.') }}</p><div class="mt-2 flex flex-wrap gap-2"><RiskLevelBadge level="Observation" compact /><RiskLevelBadge level="Anomaly" compact /><RiskLevelBadge level="RiskSignal" compact /><RiskLevelBadge level="SuspiciousPattern" compact /></div>
        <p class="mt-5 flex items-center gap-1.5 text-sm">{{ l('Handsets (estimated)', 'گوشی (تخمینی)') }}<HelpTip article="binding" part="how" :label="l('Estimated', 'تخمینی')" :text="l('A distinct count, within about 0.5% of the exact one.', 'شمارش یکتا با خطای حدود ۰٫۵٪.')" /></p>
      </section>

      <section :class="card" class="col-span-7"><h2 :class="heading">{{ l('Notices', 'اعلان‌ها') }}</h2>
        <div class="mt-4 flex flex-col gap-2.5"><Notice>{{ l('Two days were not delivered in this range. They show as gaps.', 'دو روز از این بازه تحویل نشده و به شکل فاصلهٔ خالی دیده می‌شود.') }}</Notice><Notice tone="warning">{{ l('Risk figures are as of Dec 9: the data has changed since.', 'ارقام ریسک مربوط به ۱۸ آذر است و داده پس از آن تغییر کرده است.') }}<template #action><button type="button" class="h-6 min-w-8 rounded-[var(--radius-sm)] px-1 text-xs font-medium text-[var(--c-accent)] hover:underline">{{ l('Why', 'چرا') }}</button></template></Notice><Notice tone="danger">{{ l('The list could not be loaded.', 'فهرست بارگذاری نشد.') }}<template #action><Button size="sm">{{ t('states.tryAgain') }}</Button></template></Notice></div>
      </section>

      <div class="col-span-7 flex flex-col gap-5">
      <section :class="card"><h2 :class="heading">{{ l('Table', 'جدول') }}</h2>
        <table class="mt-3 w-full text-sm"><thead class="border-b"><tr :class="small"><th class="h-9 ps-2 text-start font-medium">{{ l('Device', 'دستگاه') }}</th><th class="text-start font-medium">{{ l('Row', 'ردیف') }}</th><th class="pe-2 text-end font-medium" aria-sort="descending"><button type="button" class="inline-flex h-7 items-center gap-1 text-[var(--c-text)]">{{ l('Bindings', 'پیوند') }}<Icon name="down" :size="13" /></button></th></tr></thead>
          <tbody class="divide-y"><tr v-for="([look, name], i) in rowStates" :key="name" class="h-10" :class="look"><td class="ps-2"><bdi>{{ ['Galaxy A54 5G', 'Redmi Note 12S', 'Nokia 105'][i] }}</bdi></td><td :class="small">{{ name }}</td><td class="tabular pe-2 text-end">{{ n([300_100, 225_500, 184_000][i]!) }}</td></tr><tr class="h-10"><td colspan="3" class="px-2"><span class="block h-3 w-4/5 motion-safe:animate-pulse rounded-full bg-[var(--c-surface-sunken)]" /><span class="sr-only">{{ l('Loading', 'در حال بارگذاری') }}</span></td></tr></tbody></table>
        <div class="mt-4 grid grid-cols-2 gap-4 border-t pt-4 text-center text-sm"><div class="flex flex-col items-center gap-1.5"><p class="font-medium">{{ l('No model matches', 'مدلی پیدا نشد') }}</p><p :class="small">{{ l('Two filters are on.', 'دو فیلتر فعال است.') }}</p><Button size="sm">{{ l('Clear the filters', 'پاک کردن فیلترها') }}</Button></div><div class="flex flex-col items-center gap-1.5"><p class="font-medium">{{ l('Could not be loaded', 'بارگذاری نشد') }}</p><p :class="small">{{ l('The server did not answer in time.', 'سرور به‌موقع پاسخ نداد.') }}</p><Button size="sm">{{ t('states.tryAgain') }}</Button></div></div>
      </section>
      <section :class="card" class="flex items-center gap-4"><div class="flex-1"><h2 :class="heading">{{ l('In a dialog', 'در یک پنجره') }}</h2><p class="mt-1 text-pretty" :class="small">{{ l('The days and the help open over the dialog. Escape closes the innermost of them, then the dialog.', 'تقویم و راهنما روی پنجره باز می‌شوند. Escape اول داخلی‌ترین بخش باز و سپس پنجره را می‌بندد.') }}</p></div><Button class="h-(--control-h)" @click="dialog = true">{{ l('Open a dialog', 'باز کردن پنجره') }}</Button></section>
      <section :class="card" class="flex-1">
        <h2 :class="heading">{{ l('One height for a row of controls', 'یک ارتفاع برای یک ردیف') }}</h2>
        <div v-for="[name, height] in densities" :key="name" class="mt-3 flex items-center gap-3" :style="{ '--control-h': height }"><span class="w-20" :class="small">{{ name }}</span><Select v-model="vendor" class="w-40" :label="l('Vendor', 'سازنده')" :options="options" /><input class="control w-28" :aria-label="l('Example', 'نمونه')" :value="calendarOf(stage.lang).read('2026-12-12').slice(0, 6)" /><Button class="h-(--control-h)">{{ t('dashboard.page.export') }}</Button></div>
      </section>
      </div>

      <div class="col-span-5 flex flex-col gap-5">
      <section :class="card"><h2 :class="heading">{{ l('Text', 'متن') }}</h2>
        <div v-for="[look, name, spec] in type" :key="spec" class="flex min-h-10 items-center gap-3 border-b last:border-0"><span class="min-w-0 flex-1" :class="look">{{ name }}</span><span class="tabular text-xs text-[var(--c-text-muted)]" dir="ltr">{{ spec }}</span></div>
      </section>
      <section :class="card" class="flex-1"><div class="flex items-center justify-between"><h2 :class="heading">{{ l('Motion', 'حرکت') }}</h2><Button class="h-(--control-h)" @click="played = !played">{{ l('Play', 'پخش') }}</Button></div>
        <div v-for="[name, why, time] in motions" :key="name" class="flex min-h-12 items-center gap-3 border-b last:border-0"><span class="min-w-0 flex-1 text-sm">{{ name }}<span class="block" :class="small">{{ why }}</span></span><span class="relative h-1 w-20 rounded-full bg-[var(--c-surface-sunken)]" dir="ltr" aria-hidden="true"><span class="absolute -top-1 size-3 rounded-full bg-[var(--c-accent)] ease-out motion-safe:transition-[left]" :style="{ left: played ? '68px' : '0px', transitionDuration: `${time}ms` }" /></span><span class="tabular w-14 text-end" :class="small">{{ n(time) }} {{ l('ms', 'م‌ث') }}</span></div>
        <p class="mt-2" :class="small">{{ l('Motion only shows where something came from. With reduced motion, nothing moves.', 'حرکت فقط نشان می‌دهد هر چیز از کجا آمده است. با حرکت کاهش‌یافته، چیزی جابه‌جا نمی‌شود.') }}</p>
      </section>
      </div>
    </div>
    <Modal :open="dialog" size="sm" :title="l('Request a list', 'درخواست فهرست')" @close="dialog = false" @submit="dialog = false">
      <div class="flex flex-col gap-4">
        <Field v-slot="{ id }" :label="l('Vendor', 'سازنده')"><Select :id="id" v-model="vendor" :options="options" autofocus /></Field>
        <Field :label="l('Threshold', 'آستانه')"><template #help><HelpTip article="threshold" :label="l('Threshold', 'آستانه')" /></template><template #default="{ id }"><input :id="id" class="control tabular" :value="n(283)" /></template></Field>
        <Field v-slot="{ id }" :label="l('From', 'از')"><DateInput :id="id" v-model="from" :max="TODAY" /></Field>
      </div>
      <template #actions><Button variant="ghost" class="h-(--control-h)" @click="dialog = false">{{ t('actions.cancel') }}</Button><Button type="submit" variant="primary" class="h-(--control-h)">{{ l('Request', 'درخواست') }}</Button></template>
    </Modal>
  </Frame>
</template>
