<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import Pagination from '@/design-system/Pagination.vue'
import { calendarOf } from '../calendars'
import { MODELS, NEW_MODELS } from '../data'
import Field from '../parts/Field.vue'
import Frame from '../parts/Frame.vue'
import Icon from '../parts/Icon.vue'
import PageHeader from '../parts/PageHeader.vue'
import Search from '../parts/Search.vue'
import Select from '../parts/Select.vue'
import { l, n, stage } from '../useStage'

/** Proposal 6: where "New models" belongs. Today it is the last words of a sentence. */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const tab = ref('catalogue')
const tabs = computed(() => [
  { id: 'catalogue', label: l('Catalogue', 'کاتالوگ') },
  { id: 'new', label: t('pages.newModels'), count: n(NEW_MODELS.length) },
])
const term = ref('')
const vendor = ref('')
const type = ref('')
const os = ref('')
const all = (text: string, values: string[]) => [{ value: '', label: text }, ...values.map((v) => ({ value: v, label: v }))]
const rows = computed(() =>
  (tab.value === 'new' ? NEW_MODELS : MODELS).filter((m) => (!vendor.value || m.vendor === vendor.value) && (!type.value || m.type === type.value) && `${m.name} ${m.vendor} ${m.tac}`.toLowerCase().includes(term.value.toLowerCase())),
)
const date = computed(() => calendarOf(stage.lang).read('2026-12-12'))
const oldSelect = 'max-w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5 text-xs'
</script>

<template>
  <Frame current="devices" :bar="today" :crumbs="[t('nav.devices')]" :sub="stage.v === 'c' ? [{ key: 'catalogue', label: l('Catalogue', 'کاتالوگ'), current: tab === 'catalogue' }, { key: 'new', label: t('pages.newModels'), current: tab === 'new' }] : undefined">
    <template #header>
      <PageHeader v-if="!today" v-model:tab="tab" :title="t('nav.devices')" article="devices" fresh :tabs="stage.v === 'a' ? tabs : undefined">
        <template v-if="stage.v === 'b'" #actions><Button @click="tab = 'new'"><Icon name="sparkle" :size="15" />{{ t('pages.newModels') }}<span class="tabular rounded-full bg-[var(--c-surface-sunken)] px-1.5 text-2xs">{{ n(NEW_MODELS.length) }}</span></Button></template>
      </PageHeader>
    </template>

    <div class="flex flex-col" :class="today ? 'gap-5' : 'gap-4'">
      <header v-if="today">
        <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.devices') }}</h1>
        <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">{{ t('screens.devices.everyDeviceModelOnTheNetworkBy') }}<a href="#" class="ms-1 text-[var(--c-accent)] hover:underline" @click.prevent="tab = 'new'">{{ t('screens.devices.newModels') }}</a></p>
      </header>

      <Card v-if="today" data-first>
        <div class="flex flex-col gap-3">
          <div class="flex items-start gap-3">
            <input v-model="term" type="search" :placeholder="t('screens.devices.modelNameBrandTACIMEIIMSIOr')" class="w-full min-w-0 flex-1 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 py-2 text-sm" />
            <Button variant="primary" size="lg">{{ t('screens.audit.search') }}</Button>
          </div>
          <div class="flex flex-wrap items-center gap-2 border-t pt-3">
            <select :class="oldSelect"><option>{{ t('screens.devices.allManufacturers') }}</option></select>
            <select :class="oldSelect"><option>{{ t('screens.devices.allDeviceTypes') }}</option></select>
            <select :class="oldSelect"><option>{{ t('screens.devices.allOperatingSystems') }}</option></select>
            <p class="tabular ms-auto text-2xs text-[var(--c-text-muted)]">{{ n(87160) }} {{ t('screens.devices.model', 87160) }} · {{ n(340) }} {{ t('screens.devices.ms3') }}</p>
          </div>
        </div>
      </Card>
      <section v-else data-first class="grid grid-cols-[minmax(16rem,2fr)_1fr_1fr_1fr] items-end gap-3 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4" :aria-label="l('Filters', 'فیلترها')">
        <Field v-slot="{ id }" :label="t('screens.audit.search')"><Search :id="id" v-model="term" :placeholder="t('screens.devices.modelNameBrandTACIMEIIMSIOr')" /></Field>
        <Field v-slot="{ id }" :label="t('dashboard.cards.top.headers.manufacturer')"><Select :id="id" v-model="vendor" :options="all(t('logs.any'), ['Apple', 'HMD', 'Quectel', 'Samsung', 'Xiaomi'])" /></Field>
        <Field v-slot="{ id }" :label="t('dashboard.lens.filters.deviceType')"><Select :id="id" v-model="type" :options="all(t('logs.any'), ['Smartphone', 'Modem', 'Feature phone', 'Tablet'])" /></Field>
        <Field v-slot="{ id }" :label="t('dashboard.form.filters.operatingSystem')"><Select :id="id" v-model="os" :options="all(t('logs.any'), ['Android', 'iOS', 'Linux'])" /></Field>
      </section>

      <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
        <div v-if="!today" class="flex min-h-11 items-center gap-4 border-b px-4 text-sm">
          <p class="tabular font-semibold" role="status">{{ tab === 'new' ? l(`${n(rows.length)} models first seen in the last 7 days`, `${n(rows.length)} مدل در ۷ روز اخیر برای نخستین بار دیده شد`) : l(`${n(87160)} models`, `${n(87160)} مدل`) }}</p>
          <button v-if="stage.v === 'b' && tab === 'new'" type="button" class="text-xs text-[var(--c-accent)] hover:underline" @click="tab = 'catalogue'">{{ l('Back to all models', 'بازگشت به همهٔ مدل‌ها') }}</button>
        </div>
        <table class="w-full text-sm">
          <thead class="border-b text-xs text-[var(--c-text-secondary)]">
            <tr>
              <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('pages.device') }}</th>
              <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('risk.columns.tac') }}</th>
              <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('screens.devices.type') }}</th>
              <th v-if="tab === 'new'" scope="col" class="px-3 py-2 text-start font-medium">{{ l('First seen', 'اولین مشاهده') }}</th>
              <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.lens.units.bindings') }}</th>
              <th scope="col" class="px-3 py-2 pe-4 text-end font-medium">{{ t('dashboard.lens.units.handsets') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            <tr v-for="m in rows" :key="m.tac" class="hover:bg-[var(--c-surface-hover)]">
              <td class="px-3 py-2">
                <a href="#" class="flex w-fit items-center gap-3" @click.prevent><span class="grid size-8 place-items-center rounded-[var(--radius-sm)] border text-[var(--c-text-muted)]"><NavIcon name="devices" :size="16" /></span><span><bdi class="block font-medium">{{ m.name }}</bdi><bdi class="block text-xs text-[var(--c-text-muted)]">{{ m.vendor }}</bdi></span></a>
              </td>
              <td class="tabular px-3 py-2"><bdi dir="ltr">{{ m.tac }}</bdi></td>
              <td class="px-3 py-2"><bdi>{{ m.type }}</bdi></td>
              <td v-if="tab === 'new'" class="px-3 py-2">{{ date }}</td>
              <td class="tabular px-3 py-2 text-end font-medium">{{ n(m.bindings) }}</td>
              <td class="tabular px-3 py-2 pe-4 text-end">{{ n(m.handsets) }}</td>
            </tr>
          </tbody>
        </table>
        <Pagination v-if="tab === 'catalogue'" :page="1" :page-size="25" :total="87160" />
      </section>
    </div>
  </Frame>
</template>
