<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { calendarOf } from '../calendars'
import { RULES } from '../data'
import { openArticle } from '../articles'
import Frame from '../parts/Frame.vue'
import HelpTip from '../parts/HelpTip.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PageHeader from '../parts/PageHeader.vue'
import Pill from '../parts/Pill.vue'
import ViewBar from '../parts/ViewBar.vue'
import Widget from '../parts/Widget.vue'
import { l, n, ordered, stage } from '../useStage'
import EventsNext from './EventsNext.vue'
import EventsToday from './EventsToday.vue'
import MonitoringFrame from './MonitoringFrame.vue'

/**
 * Proposals 1 and 2: what stands above the work, on a page with parts, a page with a parent and a page with a warning. `own`
 * and `edit` are a person's own dashboard, read and being edited: the widest header there is, drawn when the proposals were
 * put together, so they have no picture of today's page.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const page = computed(() => stage.page || 'events')
const day = computed(() => calendarOf(stage.lang).read('2026-12-12'))
const riskTabs = computed(() => [
  { id: 'overview', label: t('screens.risk.overview') },
  { id: 'imei', label: t('dashboard.titles.sharedImeis') },
  { id: 'sim', label: t('dashboard.titles.simsOnManyImeis') },
  { id: 'number', label: t('charts.simChanges') },
  { id: 'rules', label: t('dashboard.widget.labels.rules') },
])
const tab = ref('overview')
const facts = computed(() => [
  [l('Vendor', 'سازنده'), 'Samsung'],
  [l('Type', 'نوع'), 'Smartphone'],
  [l('Operating system', 'سیستم‌عامل'), 'Android'],
  [t('risk.columns.tac'), '35000001'],
])
const kpis = computed(() => [
  [t('charts.activeBindings'), 300_100, t('screens.devices.numberSIMHandset')],
  [t('dashboard.lens.units.handsets'), 208_400, t('screens.devices.distinctIMEIsEstimated')],
  [t('dashboard.cards.risk.deviceTypes.unit.sims'), 251_300, t('screens.devices.distinctIMSIsEstimated')],
  [t('dashboard.widget.options.numbers'), 244_900, t('screens.devices.distinctMSISDNsEstimated')],
] as Array<[string, number, string]>)
const editing = computed(() => page.value === 'edit')
const own = computed(() => l('Handsets and SIMs of the southern provinces, weekly', 'گوشی‌ها و سیم‌کارت‌های استان‌های جنوبی، هفتگی'))
const tile = 'rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4'
const icon = 'grid size-8 place-items-center rounded-[var(--radius-md)] text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] disabled:opacity-40'
const bars: Array<[number, number]> = Array.from({ length: 46 }, (_, i) => [24 + ((i * 17) % 26), 20 + ((i * 11) % 27)])
</script>

<template>
  <MonitoringFrame v-if="page === 'events' || page === 'status'" :today="today">
    <EventsToday v-if="today" />
    <EventsNext v-else />
  </MonitoringFrame>

  <!-- A page with a parent. -->
  <Frame v-else-if="page === 'device'" current="devices" :bar="today" :crumbs="[t('nav.devices'), t('pages.device')]">
    <template #header>
      <PageHeader v-if="!today" title="Galaxy A54 5G" :parent="t('nav.devices')" article="devices" fresh />
    </template>
    <div class="flex flex-col gap-5">
      <nav v-if="today" class="text-xs text-[var(--c-text-muted)]">
        <a href="#" class="hover:text-[var(--c-text)]" @click.prevent>{{ t('nav.devices') }}</a><span aria-hidden="true"> / </span><span class="tabular">35000001</span>
      </nav>
      <Card data-first>
        <div class="flex flex-wrap items-center gap-5">
          <div class="grid size-28 shrink-0 place-items-center rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] text-[var(--c-text-muted)]"><NavIcon name="devices" :size="36" /></div>
          <div v-if="today" class="min-w-0 flex-1">
            <h1 class="text-xl font-semibold tracking-tight">Galaxy A54 5G</h1>
            <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">Samsung · Smartphone · Android</p>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <span class="tabular rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-2 py-0.5 text-xs">{{ t('risk.columns.tac') }} 35000001</span>
              <span class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-2 py-0.5 text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.gsmaSnapshotV') }}12</span>
            </div>
          </div>
          <dl v-else class="grid flex-1 grid-cols-4 gap-x-8 gap-y-3 text-sm">
            <div v-for="[name, value] in facts" :key="name"><dt class="text-xs text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="mt-0.5 font-medium"><bdi>{{ value }}</bdi></dd></div>
          </dl>
        </div>
      </Card>
      <div class="grid grid-cols-4 gap-3">
        <Card v-for="[name, value, unit] in kpis" :key="name">
          <p class="text-[var(--c-text-muted)]" :class="today ? 'text-2xs' : 'text-xs'">{{ name }}</p>
          <p class="tabular mt-1 text-xl font-semibold">{{ n(value) }}</p>
          <p class="mt-0.5 text-[var(--c-text-muted)]" :class="today ? 'text-2xs' : 'text-xs'">{{ unit }}</p>
        </Card>
      </div>
      <Card :title="t('screens.devices.dailyMovement')" :subtitle="t('screens.devices.addAndRemoveEventsNotDevices')">
        <div class="flex h-44 items-center gap-1" aria-hidden="true">
          <span v-for="([up, down], i) in bars" :key="i" class="flex h-full flex-1 flex-col"><span class="flex h-1/2 items-end"><span class="w-full rounded-t-[1px] bg-[var(--c-success)]" :style="{ height: `${up * 1.8}%` }" /></span><span class="h-1/2"><span class="block w-full rounded-b-[1px] bg-[var(--c-danger)]" :style="{ height: `${down * 1.8}%` }" /></span></span>
        </div>
      </Card>
    </div>
  </Frame>

  <!-- A page with parts, how current it is, and a warning that must never go away. -->
  <Frame v-else-if="page === 'risk'" current="risk" :bar="today" :crumbs="[t('nav.risk')]">
    <template #header>
      <PageHeader v-if="!today" v-model:tab="tab" :title="t('nav.risk')" article="risk" fresh :tabs="riskTabs" />
    </template>
    <div class="flex flex-col gap-5">
      <header v-if="today" class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.risk') }}</h1>
          <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">{{ t('screens.risk.numbersSIMsAndIMEIsWhoseObservedChanges') }}</p>
        </div>
        <div class="tabular flex flex-wrap gap-2 text-xs text-[var(--c-text-secondary)]">
          <span class="inline-flex items-center rounded-full border px-2.5 py-1">{{ t('dashboard.cards.freshness.dataThrough') }} {{ day }}</span>
          <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"><span class="size-1.5 rounded-full bg-[var(--c-success)]" />{{ t('screens.risk.riskAsOf') }} {{ day }}</span>
          <span class="inline-flex items-center rounded-full border px-2.5 py-1">{{ t('dashboard.widget.labels.rules') }} a1b2c3d4</span>
        </div>
      </header>
      <SegmentedControl v-if="today" v-model="tab" class="w-fit" tabs :options="riskTabs.map((x) => ({ value: x.id, label: x.label }))" :label="t('nav.risk')" />
      <Notice v-else>
        {{ l('Observed, not proven: a level says how strong the evidence is, never that anyone did anything.', 'مشاهده‌شده، نه اثبات‌شده: سطح، قدرت شواهد را نشان می‌دهد و هرگز عملی را به کسی نسبت نمی‌دهد.') }}
        <template #action><button type="button" class="h-6 rounded-[var(--radius-sm)] px-1 text-xs font-medium whitespace-nowrap text-[var(--c-accent)] hover:underline" @click="openArticle = { id: 'risk', part: 'misread' }">{{ l('What this means', 'این یعنی چه') }}</button></template>
      </Notice>
      <div data-first class="grid grid-cols-2 gap-3 xl:grid-cols-4" :class="today ? '' : 'whole-titles'">
        <Card v-for="r in RULES" :key="r.rule" :title="ordered(t(`risk.rules.${r.rule}.title`))">
          <div class="flex flex-col gap-2 text-xs">
            <p class="tabular text-2xl font-semibold">{{ n(r.listed) }}</p>
            <div class="flex flex-wrap items-center gap-2">
              <RiskLevelBadge level="Anomaly" :capped="r.defects > 20" compact :class="today ? '' : 'whitespace-normal!'" />
              <span v-if="r.defects" class="tabular text-2xs text-[var(--c-text-muted)]">+ {{ n(r.defects) }} {{ t('screens.risk.dataQualityNotRisk') }}</span>
              <HelpTip v-if="!today && r.defects > 20" article="risk" part="limits" :label="l('Held by feed defects', 'نگه‌داشته به سبب نقص داده')" :text="l('The daily files carry a known fault in this rule’s window, so it cannot rise above Anomaly.', 'فایل‌های روزانه در بازهٔ این قاعده نقص شناخته‌شده دارند، بنابراین از سطح ناهنجاری بالاتر نمی‌رود.')" />
            </div>
            <a href="#" class="inline-flex h-6 w-fit items-center text-xs text-[var(--c-accent)] hover:underline" @click.prevent>{{ t('screens.risk.openList') }}</a>
          </div>
        </Card>
      </div>
      <p v-if="today" class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.risk.observedNotProvenThisDataHasNo') }}</p>
    </div>
  </Frame>

  <!-- A person's own dashboard. What can be done to it is in the header, how it is looked at is in the line under it. -->
  <Frame v-else current="dashboard">
    <template #header>
      <PageHeader :title="own" article="dashboards" fresh>
        <template #badge>
          <button v-if="!editing" type="button" :class="icon" class="size-7!" :aria-label="l('Choose another dashboard', 'انتخاب داشبورد دیگر')"><Icon name="down" /></button>
          <Pill v-if="editing" tone="accent">{{ t('dashboard.page.editing') }}</Pill>
          <Pill v-else :dot="false">{{ l('Yours', 'شخصی') }}</Pill>
          <button v-if="!editing" type="button" :class="icon" class="size-7!" :aria-label="t('dashboard.page.addFavourite')"><Icon name="star" /></button>
        </template>
        <template #actions>
          <template v-if="editing">
            <Button class="h-(--control-h)">{{ t('dashboard.page.addWidget') }}</Button>
            <button type="button" :class="icon" :aria-label="t('dashboard.page.undo')"><Icon name="undo" /></button>
            <button type="button" :class="icon" :aria-label="t('dashboard.page.redo')" disabled><Icon name="undo" class="-scale-x-100" /></button>
            <button type="button" :class="icon" :aria-label="l('Rename and settings', 'تغییر نام و تنظیمات')"><Icon name="more" /></button>
            <Button variant="ghost" class="h-(--control-h)">{{ t('actions.cancel') }}</Button>
            <Button variant="primary" class="h-(--control-h)">{{ t('actions.save') }}</Button>
          </template>
          <template v-else>
            <Button class="h-(--control-h)">{{ t('actions.edit') }}</Button>
            <Button class="h-(--control-h)">{{ t('actions.share') }}</Button>
            <Button class="h-(--control-h)">{{ t('dashboard.page.export') }}<Icon name="down" :size="14" /></Button>
            <button type="button" :class="icon" :aria-label="l('Refresh, full screen and more', 'تازه‌سازی، تمام‌صفحه و موارد دیگر')"><Icon name="more" /></button>
          </template>
        </template>
      </PageHeader>
    </template>
    <div class="flex flex-col gap-5">
      <ViewBar whole />
      <div data-first class="grid grid-cols-4 gap-5">
        <section v-for="[name, value, unit] in kpis" :key="name" :class="tile">
          <p class="flex items-center gap-1.5 text-xs text-[var(--c-text-secondary)]">{{ name }}<HelpTip article="binding" part="how" :label="name" /></p>
          <p class="tabular mt-1 text-2xl font-semibold">{{ n(value) }}</p>
          <p class="mt-0.5 text-xs text-[var(--c-text-secondary)]">{{ unit }}</p>
        </section>
      </div>
      <div class="grid grid-cols-2 gap-5">
        <Widget v-for="title in [t('screens.devices.dailyMovement'), l('Handsets of models first seen this year, by device type and by vendor, in the southern provinces', 'گوشی‌های مدل‌هایی که امسال برای نخستین بار دیده شده‌اند، به تفکیک نوع دستگاه و سازنده، در استان‌های جنوبی')]" :key="title" :title="title" article="binding" :span="l('90 days to Dec 12, 2026', '۹۰ روز تا ۲۱ آذر ۱۴۰۵')">
          <div class="flex h-56 items-center gap-1" aria-hidden="true"><span v-for="([up, down], i) in bars" :key="i" class="flex h-full flex-1 flex-col"><span class="flex h-1/2 items-end"><span class="w-full rounded-t-[1px] bg-[var(--c-success)]" :style="{ height: `${up * 1.8}%` }" /></span><span class="h-1/2"><span class="block w-full rounded-b-[1px] bg-[var(--c-danger)]" :style="{ height: `${down * 1.8}%` }" /></span></span></div>
        </Widget>
      </div>
    </div>
  </Frame>
</template>
