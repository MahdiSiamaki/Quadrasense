<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '@/design-system/Card.vue'
import DateField from '@/design-system/DateField.vue'
import PeriodPicker from '@/features/monitoring/PeriodPicker.vue'
import { field } from '@/features/monitoring/logFilters'
import { calendarOf, gregorian, persian as jalali, type Calendar } from '../calendars'
import DateInput from '../parts/DateInput.vue'
import DatePanel from '../parts/DatePanel.vue'
import Field from '../parts/Field.vue'
import PeriodField, { type Period } from '../parts/PeriodField.vue'
import { l, stage } from '../useStage'
import MonitoringFrame from './MonitoringFrame.vue'

/**
 * Proposal 4. Today: the product's own two controls, the browser's in English and ours in Persian. Proposed: one control,
 * shown working in the page's language and then in both calendars side by side, so the sameness can be judged.
 */
const { t } = useI18n()
const own = computed(() => calendarOf(stage.lang))
const custom = ref({ minutes: 0, currentOnly: false })
const single = ref('2026-12-13')
const period = ref<Period>({ preset: '', from: '2026-12-01', to: '2026-12-13', start: '00:00', end: '23:59' })
const problem = ref('')
const pairs: Array<{ calendar: Calendar; name: string; lang: string }> = [
  { calendar: gregorian, name: 'Gregorian · English', lang: 'en' },
  { calendar: jalali, name: 'جلالی · فارسی', lang: 'fa' },
]
const days = ref(['2026-12-13', '2026-12-13'])
const periods = ref<Period[]>([{ ...period.value }, { ...period.value }])
const bad = ref(['2026-12-20', '2026-12-20'])
const problems = ref<Array<string | null>>([null, null])
</script>

<template>
  <MonitoringFrame :today="stage.v === 'today'">
    <template v-if="stage.v === 'today'">
      <h2 class="text-lg font-semibold">{{ t('monitor.events') }}</h2>
      <Card data-first><PeriodPicker v-model="custom" all /></Card>
      <Card :title="l('One day', 'یک روز')" :subtitle="l('The same control in a form: 13 other places in the product.', 'همین کنترل در یک فرم: ۱۳ جای دیگر محصول.')">
        <div class="w-44 text-xs"><label for="today-day">{{ t('logs.from') }}</label><DateField id="today-day" v-model="single" :class="field" /></div>
      </Card>
    </template>

    <template v-else>
      <Card data-first :title="l('In the page’s own language', 'به زبان صفحه')">
        <div class="grid max-w-3xl grid-cols-[14rem_20rem] gap-x-5 gap-y-4">
          <Field v-slot="{ id, described }" :label="l('One day', 'یک روز')" :hint="problem ? undefined : `${l('In the other calendar', 'در تقویم دیگر')}: ${single ? own.other(single) : '—'}`" :error="problem || undefined">
            <DateInput :id="id" v-model="single" max="2026-12-13" :described-by="described" @problem="problem = $event" />
          </Field>
          <Field v-slot="{ id }" :label="t('analysis.window')"><PeriodField :id="id" v-model="period" times all /></Field>
        </div>
      </Card>

      <section v-for="(pair, i) in pairs" :key="pair.name" :lang="pair.lang" :dir="pair.calendar.dir" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
        <h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ pair.name }}</h2>
        <div class="flex flex-wrap items-start gap-x-8 gap-y-5 p-4">
          <div class="flex w-56 flex-col gap-4">
            <Field v-slot="{ id }" :label="pair.lang === 'fa' ? 'یک روز' : 'One day'"><DateInput :id="id" v-model="days[i]!" :calendar="pair.calendar" max="2026-12-13" /></Field>
            <Field v-slot="{ id }" :label="pair.lang === 'fa' ? 'بازهٔ زمانی' : 'Time range'"><PeriodField :id="id" v-model="periods[i]!" :calendar="pair.calendar" times /></Field>
            <Field v-slot="{ id, described }" :label="pair.lang === 'fa' ? 'روزی که مجاز نیست' : 'A day that is not allowed'" :error="problems[i] ?? (pair.lang === 'fa' ? 'آخرین روز مجاز ۲۲ آذر ۱۴۰۵ است' : 'The latest day is Dec 13, 2026')">
              <DateInput :id="id" v-model="bad[i]!" :calendar="pair.calendar" max="2026-12-13" :described-by="described" @problem="problems[i] = $event" />
            </Field>
            <Field v-slot="{ id }" :label="pair.lang === 'fa' ? 'غیرفعال' : 'Disabled'"><DateInput :id="id" model-value="2026-12-13" :calendar="pair.calendar" disabled /></Field>
          </div>
          <div class="rounded-[var(--radius-lg)] border p-3 shadow-[var(--shadow-md)]"><DatePanel :calendar="pair.calendar" :from="days[i] || null" :to="days[i] || null" max="2026-12-13" @pick="days[i] = $event" /></div>
          <div class="rounded-[var(--radius-lg)] border p-3 shadow-[var(--shadow-md)]"><DatePanel :calendar="pair.calendar" :months="2" :from="periods[i]!.from" :to="periods[i]!.to" max="2026-12-13" @pick="periods[i] = { ...periods[i]!, preset: '', from: $event, to: $event }" /></div>
        </div>
      </section>
    </template>
  </MonitoringFrame>
</template>
