<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Pagination from '@/design-system/Pagination.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { openArticle } from '../articles'
import { calendarOf } from '../calendars'
import { RISK_ROWS, type RiskRow } from '../data'
import Field from '../parts/Field.vue'
import Frame from '../parts/Frame.vue'
import HelpTip from '../parts/HelpTip.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PageHeader from '../parts/PageHeader.vue'
import Pill from '../parts/Pill.vue'
import RowButton, { opensRow } from '../parts/RowButton.vue'
import Select from '../parts/Select.vue'
import { l, n, ordered, stage } from '../useStage'

/**
 * Proposal 8: the widest table of the product. Today its reasons, which say why a row is listed at all, stand in the last
 * of 15 columns, past the edge of the screen. As approved, a row opens to its reasons and every other measure.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const before = computed(() => calendarOf(stage.lang).read('2026-12-09'))
const from = computed(() => calendarOf(stage.lang).read('2026-11-10'))
const tab = ref('imei')
const tabs = computed(() => [
  { id: 'overview', label: t('screens.risk.overview') },
  { id: 'imei', label: t('dashboard.titles.sharedImeis') },
  { id: 'sim', label: t('dashboard.titles.simsOnManyImeis') },
  { id: 'number', label: t('charts.simChanges') },
  { id: 'rules', label: t('dashboard.widget.labels.rules') },
])
const RULE_KEYS = ['SharedImeiSims30', 'SharedImeiNumbers30', 'SharedImeiSimsEver', 'SharedImeiSimsNotRemoved']
const ruleOptions = computed(() => RULE_KEYS.map((k) => ({ value: k, label: ordered(t(`risk.rules.${k}.title`)) })))
const rule = ref(RULE_KEYS[0]!)
const view = ref('risk')
const views = computed(() => [{ value: 'risk', label: t('dashboard.widget.options.risk') }, { value: 'quality', label: t('dashboard.widget.options.dataQualityNotRisk') }])
/**
 * What is typed, and what is asked of the server. The list follows when the field is left or Enter is pressed, not at every key:
 * the server keeps a record of each threshold somebody asks for.
 */
const typed = ref(n(283))
const threshold = ref(283)
const tooLow = ref(false)
function ask() {
  const wanted = Number(typed.value.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/\D/g, '')) || 0
  tooLow.value = wanted < 5
  if (!tooLow.value) threshold.value = wanted
}
function configured() {
  typed.value = n(283)
  ask()
}
const type = ref('')
const types = [...new Set(RISK_ROWS.map((r) => r.type))]
const size = ref('50')
const analysis = ref(false)
const rows = computed(() => (stage.state === 'empty' ? [] : RISK_ROWS.filter((r) => r.sims > threshold.value && (!type.value || r.type === type.value))))
const total = computed(() => (rows.value.length === RISK_ROWS.length ? 412 : rows.value.length))

const open = ref<Record<string, boolean>>({ [RISK_ROWS[0]!.key]: true })

const reasons = (r: RiskRow) =>
  [
    l(`${n(r.sims)} SIMs were added in the 30 days to ${before.value}. The threshold is more than ${n(283)}.`, `${n(r.sims)} سیم‌کارت در ۳۰ روز منتهی به ${before.value} اضافه شده است. آستانه بیش از ${n(283)} است.`),
    l(`SIMs were added on ${n(r.days)} of 30 days, ${n(r.oneDay)} of them on one day.`, `در ${n(r.days)} روز از ۳۰ روز سیم‌کارت اضافه شده و ${n(r.oneDay)} مورد آن در یک روز بوده است.`),
    l(`${n(r.numbers)} different numbers came with them.`, `${n(r.numbers)} شمارهٔ متفاوت همراه آن‌ها بوده است.`),
  ].slice(0, r.reasons)
const measures = (r: RiskRow) =>
  [
    [l('SIMs added, 7 days', 'سیم‌کارت اضافه‌شده، ۷ روز'), n(Math.round(r.sims / 5))],
    [l('SIMs added, before screens', 'سیم‌کارت اضافه‌شده، پیش از غربالگری'), n(r.sims + r.aside)],
    [l('Adds set aside as feed defects', 'اضافه‌های کنارگذاشته به سبب نقص ورودی'), n(r.aside)],
    [l('SIMs ever', 'همهٔ سیم‌کارت‌ها'), n(r.ever)],
    [l('Numbers ever', 'همهٔ شماره‌ها'), n(r.ever - 12)],
    [l('SIMs not yet removed', 'سیم‌کارت‌های حذف‌نشده'), n(r.notRemoved)],
    [l('Known only from the first dump', 'فقط در بارگذاری اولیه'), n(r.aside + 4)],
    [t('risk.columns.tac'), r.key.slice(0, 8)],
  ] as Array<[string, string]>
const th = 'px-3 py-2 text-xs font-medium text-[var(--c-text-secondary)]'
const oldControl = 'mt-1 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2.5 py-1.5 text-sm'
const oldLabel = 'block text-2xs font-medium text-[var(--c-text-muted)]'
const bars = [98, 88, 78, 70, 58, 44, 34, 33, 25, 20, 9, 19, 18, 12, 9, 9]
</script>

<template>
  <!-- ============ Today ============ -->
  <Frame v-if="today" current="risk" bar :crumbs="[t('nav.risk')]">
    <div class="flex flex-col gap-5">
      <header>
        <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.risk') }}</h1>
        <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">{{ t('screens.risk.numbersSIMsAndIMEIsWhoseObservedChanges') }}</p>
        <div class="mt-2 flex gap-2 text-xs text-[var(--c-text-secondary)]"><span v-for="chip in [l(`Data through ${calendarOf('en').read('2026-12-12')}`, `داده تا ${calendarOf('fa').read('2026-12-12')}`), `${t('screens.risk.riskAsOf')} ${before}`, l('Rules 0a1b2c3d', 'قواعد 0a1b2c3d')]" :key="chip" class="rounded-full border bg-[var(--c-surface)] px-2.5 py-1">{{ chip }}</span></div>
      </header>
      <p class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-4 py-3 text-sm">{{ l(`The data has changed since these measures were computed - a new, late or corrected day, a GSMA version activated, or the storage floors changed. New measures are computed while the import worker is idle. Until then, everything here is as of ${before}.`, `داده‌ها پس از محاسبهٔ این سنجه‌ها تغییر کرده‌اند: روزی جدید، دیررس یا اصلاح‌شده، فعال شدن نسخه‌ای از GSMA یا تغییر حد ذخیره‌سازی. سنجه‌های جدید هنگام بیکار بودن پردازشگر ورود محاسبه می‌شوند. تا آن زمان داده‌های این صفحه مربوط به ${before} است.`) }}</p>
      <SegmentedControl v-model="tab" class="w-fit" tabs :options="tabs.map((x) => ({ value: x.id, label: x.label }))" :label="t('nav.risk')" />
      <div class="flex flex-col gap-4">
        <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div><span :class="oldLabel">{{ t('dashboard.widget.labels.rule') }}</span><SegmentedControl v-model="rule" class="mt-1" :options="ruleOptions" :label="t('dashboard.widget.labels.rule')" /></div>
          <div><span :class="oldLabel">{{ t('dashboard.form.view') }}</span><SegmentedControl v-model="view" class="mt-1" :options="views" :label="t('dashboard.form.view')" /></div>
          <div class="flex items-end gap-2"><label><span :class="oldLabel">{{ t('screens.risk.moreThan') }}{{ l('SIMs (IMSIs)', 'سیم‌کارت') }})</span><input v-model="typed" class="tabular w-24" :class="oldControl" /></label><Button size="sm">{{ t('actions.apply') }}</Button></div>
          <label><span :class="oldLabel">{{ t('dashboard.lens.filters.deviceType') }}</span><select v-model="type" :class="oldControl" class="w-72"><option value="">{{ t('screens.devices.allDeviceTypes') }}</option><option v-for="x in types" :key="x">{{ x }}</option></select></label>
          <div class="ms-auto flex items-end gap-2"><label><span :class="oldLabel">{{ t('dashboard.widget.options.rows') }}</span><select :class="oldControl"><option>{{ n(50) }}</option></select></label><Button size="sm">{{ t('dashboard.cards.run.export') }}</Button></div>
        </div>
        <div class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">
          <p><span class="font-medium text-[var(--c-text)]">{{ ruleOptions[0]!.label }}.</span>{{ l(`Window ${from} – ${before}, 30 of 30 days have data Configured threshold: more than 283; stored from 6.`, `بازه ${from} تا ${before}، برای ۳۰ روز از ۳۰ روز داده داریم آستانهٔ تنظیم‌شده بیش از ۲۸۳، ذخیره از ۶.`) }}</p>
          <p class="rounded-[var(--radius-md)] border border-[var(--c-warning)] bg-[var(--c-warning-subtle)] px-3 py-2 text-[var(--c-text)]">{{ l(`30 of this window's days are flagged by the feed-quality monitor for shifted IMEIs or SIMs with several numbers (${from} – ${before}). Rows matching those defects are set aside, and what remains is shown as an anomaly at most, never a risk signal.`, `۳۰ روز از این بازه را پایشگر کیفیت دادهٔ ورودی به دلیل IMEI جابه‌جاشده یا سیم‌کارت چندشماره‌ای علامت زده است (${from} تا ${before}). ردیف‌های دارای این نقص کنار گذاشته می‌شوند و موارد باقی‌مانده حداکثر در سطح ناهنجاری قرار می‌گیرند.`) }}</p>
        </div>
        <button type="button" class="w-fit text-xs font-medium text-[var(--c-accent)] hover:underline" @click="analysis = !analysis">{{ analysis ? t('screens.risk.hideTheAnalysis') : t('screens.risk.showTheAnalysis') }}</button>
        <div data-first class="overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><div class="relative overflow-x-auto">
          <table class="w-full text-xs">
            <thead class="bg-[var(--c-surface-sunken)] align-top text-2xs text-[var(--c-text-muted)]"><tr>
              <th v-for="(h, i) in [l('Level', 'سطح'), 'IMEI', 'TAC', l('Brand', 'برند'), l('Model', 'مدل'), l('SIMs added, 30 days', 'سیم‌کارت اضافه‌شده، ۳۰ روز'), l('SIMs added, 30 days, before screens', 'سیم‌کارت اضافه‌شده، پیش از غربالگری'), l('Numbers added, 30 days', 'شمارهٔ اضافه‌شده، ۳۰ روز'), l('SIMs added, 7 days', 'سیم‌کارت اضافه‌شده، ۷ روز'), l('Adds set aside as feed defects', 'اضافه‌های کنارگذاشته به سبب نقص'), l('SIMs ever', 'همهٔ سیم‌کارت‌ها'), l('Numbers ever', 'همهٔ شماره‌ها'), l('SIMs not yet removed by the feed', 'سیم‌کارت‌های حذف‌نشده'), l('SIMs known only from the initial dump', 'فقط در بارگذاری اولیه')]" :key="h" class="px-3 py-2 font-medium" :class="i > 4 ? 'text-end whitespace-nowrap' : 'text-start'">{{ h }}</th>
              <th class="min-w-[28rem] px-3 py-2 text-start font-medium">{{ l('Reasons', 'دلایل') }}</th></tr></thead>
            <tbody><tr v-for="r in rows" :key="r.key" class="h-29 border-t align-top"><td class="px-3 py-2"><RiskLevelBadge level="Anomaly" compact /></td><td class="px-3 py-2 font-mono whitespace-nowrap text-[var(--c-accent)]"><bdi dir="ltr">{{ r.key }}</bdi></td><td class="px-3 py-2 font-mono">{{ r.key.slice(0, 8) }}</td><td class="px-3 py-2">{{ r.device.split(' ')[0] }}</td><td class="px-3 py-2 whitespace-nowrap">{{ r.device }}</td><td v-for="(v, i) in [r.sims, r.sims + r.aside, r.numbers, Math.round(r.sims / 5), r.aside, r.ever, r.ever - 12, r.notRemoved, r.aside + 4]" :key="i" class="tabular px-3 py-2 text-end">{{ n(v) }}</td><td class="px-3 py-2 text-[var(--c-text-secondary)]">{{ reasons(r).join(' ') }}</td></tr></tbody>
          </table></div>
        </div>
        <p class="text-2xs text-[var(--c-text-muted)]">{{ l(`412 listed, the first 50 reachable. Threshold: more than 283. Rules 0a1b2c3d`, `۴۱۲ مورد در فهرست، اولین ۵۰ مورد در دسترس. آستانه، بیش از ۲۸۳. قواعد 0a1b2c3d`) }}</p>
      </div>
    </div>
  </Frame>

  <!-- ============ As approved ============ -->
  <Frame v-else current="risk">
    <template #header><PageHeader v-model:tab="tab" :title="t('nav.risk')" article="risk" fresh :tabs="tabs" /></template>
    <div class="flex flex-col gap-5">
      <Notice tone="warning">
        {{ l(`Risk figures are as of ${before}: the data has changed since. New ones are worked out while the import worker is idle.`, `ارقام ریسک مربوط به ${before} است و داده پس از آن تغییر کرده است. محاسبهٔ جدید هنگام بیکار بودن پردازشگر ورود انجام می‌شود.`) }}
        <template #action><button type="button" class="h-6 min-w-8 rounded-[var(--radius-sm)] px-1 text-xs font-medium whitespace-nowrap text-[var(--c-accent)] hover:underline" @click="openArticle = { id: 'freshness', part: 'limits' }">{{ l('Why', 'چرا') }}</button></template>
      </Notice>

      <section class="flex flex-wrap items-start gap-3 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4" :aria-label="l('Filters', 'فیلترها')">
        <Field v-slot="{ id }" class="min-w-64 flex-[2]" :label="t('dashboard.widget.labels.rule')"><Select :id="id" v-model="rule" :options="ruleOptions" /></Field>
        <Field class="w-40" :label="l('More than', 'بیش از')" :error="tooLow ? l('Counts under 6 are not stored', 'مقادیر کمتر از ۶ ذخیره نمی‌شوند') : undefined" :hint="threshold === 283 ? l('The configured value', 'مقدار تنظیم‌شده') : undefined">
          <template #help><HelpTip article="threshold" :label="l('Threshold', 'آستانه')" /></template>
          <template #default="{ id, described, invalid }">
            <span class="relative flex"><input :id="id" v-model="typed" inputmode="numeric" class="control tabular w-full pe-14" :aria-describedby="described" :aria-invalid="invalid" @change="ask" /><span class="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--c-text-muted)]">{{ l('SIMs', 'سیم‌کارت') }}</span></span>
            <button v-if="threshold !== 283 && !tooLow" type="button" class="-mx-1 h-6 w-fit rounded-[var(--radius-sm)] px-1 text-start text-xs font-medium text-[var(--c-accent)] hover:underline" @click="configured">{{ l('Back to 283', 'بازگشت به ۲۸۳') }}</button>
          </template>
        </Field>
        <Field v-slot="{ id }" class="min-w-48 flex-1" :label="t('dashboard.lens.filters.deviceType')"><Select :id="id" v-model="type" :options="[{ value: '', label: l('All', 'همه') }, ...types.map((x) => ({ value: x, label: x }))]" /></Field>
        <Field :label="l('Show', 'نمایش')"><SegmentedControl v-model="view" class="[&_button]:h-[calc(var(--control-h)-2px)]" :options="views" :label="l('Show', 'نمایش')" /></Field>
      </section>

      <section v-if="analysis" class="grid grid-cols-2 gap-5">
        <div v-for="(title, k) in [t('screens.risk.whereTheThresholdSits'), t('screens.risk.whatTheListIsMadeOf')]" :key="title" class="flex flex-col rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4">
          <h2 class="flex items-center gap-1.5 text-sm font-semibold">{{ title }}<HelpTip article="threshold" :label="title" /></h2>
          <div v-if="k === 0" class="relative mt-3 flex h-40 items-end gap-1.5 border-b"><span class="absolute inset-y-0 end-0 w-[37.5%] bg-[var(--c-accent-subtle)] opacity-60" /><span v-for="(b, i) in bars" :key="i" class="relative flex-1 rounded-t-[1px]" :class="i > 9 ? 'bg-[var(--c-accent)]' : 'bg-[var(--viz-null)]'" :style="{ height: `${b}%` }" /></div>
          <ul v-else class="mt-3 flex flex-col gap-1"><li v-for="(x, i) in types" :key="x"><button type="button" class="relative flex h-9 w-full items-center justify-between px-2 text-sm hover:bg-[var(--c-surface-hover)]" :aria-pressed="type === x" @click="type = type === x ? '' : x"><span class="absolute inset-y-1 start-0 rounded-[2px] bg-[var(--c-accent-subtle)]" :style="{ width: `${[78, 46, 30][i] ?? 12}%` }" /><bdi class="relative">{{ x }}</bdi><span class="tabular relative">{{ n([212, 124, 76][i] ?? 8) }}</span></button></li></ul>
        </div>
      </section>

      <section data-first class="min-w-0 rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
        <header class="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1.5">
          <h2 class="text-sm font-semibold"><span class="tabular">{{ n(total) }}</span> {{ l('handsets', 'گوشی') }}</h2>
          <span class="tabular text-xs text-[var(--c-text-secondary)]">{{ l(`30 days to ${before}`, `۳۰ روز تا ${before}`) }}</span>
          <span class="inline-flex items-center gap-1.5"><Pill tone="warning">{{ l('30 of 30 days flagged: Anomaly at most', '۳۰ روز از ۳۰ روز علامت‌خورده: حداکثر ناهنجاری') }}</Pill><HelpTip article="risk" part="limits" :label="l('Flagged days', 'روزهای علامت‌خورده')" :text="l('These days carry a known fault in the daily files. Rows that match it are set aside, and what remains is an anomaly at most.', 'این روزها نقص شناخته‌شده‌ای در فایل روزانه دارند. ردیف‌های ناقص کنار گذاشته می‌شوند و باقی‌مانده حداکثر ناهنجاری است.')" /></span>
          <div class="ms-auto flex items-center gap-2">
            <Button variant="ghost" class="h-(--control-h)" :aria-expanded="analysis" @click="analysis = !analysis">{{ analysis ? t('screens.risk.hideTheAnalysis') : t('screens.risk.showTheAnalysis') }}</Button>
            <Button class="h-(--control-h)" :disabled="!rows.length"><Icon name="download" :size="15" />{{ t('dashboard.page.export') }}</Button>
          </div>
        </header>

        <div v-if="stage.state === 'error'" class="p-4"><Notice tone="danger">{{ l('The list could not be loaded. The figures above are not affected.', 'فهرست بارگذاری نشد. ارقام بالا مشکلی ندارند.') }}<template #action><Button size="sm" @click="stage.state = 'ready'">{{ t('states.tryAgain') }}</Button></template></Notice></div>
        <div v-else-if="!rows.length" class="flex flex-col items-center gap-2 px-4 py-14 text-center"><p class="text-sm font-medium">{{ l('No handset passes this threshold', 'هیچ گوشی از این آستانه نمی‌گذرد') }}</p><p class="text-sm text-[var(--c-text-secondary)]">{{ l('The configured value is more than 283.', 'مقدار تنظیم‌شده بیش از ۲۸۳ است.') }}</p><Button size="sm" @click="(configured(), (type = ''), (stage.state = 'ready'))">{{ l('Back to 283, all types', 'بازگشت به ۲۸۳ و همهٔ نوع‌ها') }}</Button></div>
        <table v-else class="w-full text-sm" :aria-busy="stage.state === 'loading'">
          <thead class="border-b"><tr><th class="w-9 ps-2"><span class="sr-only">{{ l('Details', 'جزئیات') }}</span></th><th scope="col" class="text-start" :class="th">{{ l('Level', 'سطح') }}</th><th scope="col" class="text-start" :class="th">IMEI</th><th scope="col" class="text-start" :class="th">{{ l('Device', 'دستگاه') }}</th><th scope="col" class="text-end" :class="th" aria-sort="descending"><span class="inline-flex items-center gap-1 text-[var(--c-text)]">{{ l('SIMs added', 'سیم‌کارت اضافه‌شده') }}<Icon name="down" :size="13" /></span></th><th scope="col" class="text-end" :class="th">{{ l('Numbers added', 'شمارهٔ اضافه‌شده') }}</th><th scope="col" class="text-end" :class="th">{{ l('Most in one day', 'بیشترین در یک روز') }}</th><th scope="col" class="text-end" :class="th">{{ l('Days with adds', 'روزهای افزودن') }}</th></tr></thead>
          <tbody v-if="stage.state === 'loading'"><tr v-for="i in 8" :key="i" class="h-12 border-b last:border-0"><td colspan="8" class="px-4"><span class="block h-3 motion-safe:animate-pulse rounded-full bg-[var(--c-surface-sunken)]" :style="{ width: `${96 - ((i * 13) % 30)}%` }" /></td></tr></tbody>
          <tbody v-else class="divide-y">
            <template v-for="r in rows" :key="r.key">
              <tr class="h-12 cursor-pointer hover:bg-[var(--c-surface-hover)]" @click="opensRow($event) && (open[r.key] = !open[r.key])">
                <td class="ps-2"><RowButton :open="!!open[r.key]" :label="`${l('Reasons and other measures of', 'دلایل و سنجه‌های دیگر')} ${r.key}`" @click="open[r.key] = !open[r.key]" /></td>
                <td class="px-3"><RiskLevelBadge :level="r.level === 'RiskSignal' ? 'Anomaly' : r.level" compact /></td>
                <td class="px-3"><a href="#" class="tabular inline-flex h-6 items-center text-[var(--c-accent)] hover:underline" @click.prevent><bdi dir="ltr">{{ r.key }}</bdi></a></td>
                <td class="px-3"><bdi>{{ r.device }}</bdi><span class="block text-xs text-[var(--c-text-secondary)]">{{ r.type }}</span></td>
                <td class="tabular px-3 text-end font-semibold">{{ n(r.sims) }}</td><td class="tabular px-3 text-end">{{ n(r.numbers) }}</td><td class="tabular px-3 text-end">{{ n(r.oneDay) }}</td><td class="tabular px-3 text-end">{{ l(`${r.days} of 30`, `${n(r.days)} از ۳۰`) }}</td>
              </tr>
              <tr v-if="open[r.key]" class="bg-[var(--c-canvas)]"><td colspan="8" class="px-4 py-4 ps-12">
                <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-8">
                  <div><h3 class="text-xs font-medium text-[var(--c-text-secondary)]">{{ l('Why it is listed', 'دلیل حضور در فهرست') }}</h3><ul class="mt-2 flex list-disc flex-col gap-1.5 ps-4 text-sm"><li v-for="x in reasons(r)" :key="x" class="text-pretty">{{ x }}</li></ul><p class="mt-3 flex gap-2"><Button size="sm">{{ l('Open its history', 'باز کردن تاریخچه') }}</Button><Button size="sm" variant="ghost">{{ l('Copy the IMEI', 'رونوشت IMEI') }}</Button></p></div>
                  <dl class="grid grid-cols-2 content-start gap-x-8 text-sm"><div v-for="[name, value] in measures(r)" :key="name" class="flex min-h-8 items-center justify-between gap-3 border-b"><dt class="text-xs text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="tabular">{{ value }}</dd></div></dl>
                </div>
              </td></tr>
            </template>
          </tbody>
        </table>
        <template v-if="rows.length && stage.state !== 'error'">
          <div class="flex flex-wrap items-center border-t">
            <Pagination class="flex-1 border-t-0!" :page="1" :page-size="Number(size)" :total="total" :loading="stage.state === 'loading'" />
            <Select v-model="size" class="me-4 w-28" :label="l('Rows to a page', 'ردیف در هر صفحه')" :options="[50, 100, 500].map((x) => ({ value: String(x), label: l(`${x} rows`, `${n(x)} ردیف`) }))" />
          </div>
          <p class="border-t px-4 py-2 text-xs text-[var(--c-text-secondary)]">{{ l('Observed, not proven.', 'مشاهده‌شده، نه اثبات‌شده.') }} <span class="text-[var(--c-text-muted)]">{{ l('Rules', 'نسخهٔ قواعد') }} <bdi dir="ltr">0a1b2c3d</bdi></span></p>
        </template>
      </section>
    </div>
  </Frame>
</template>
