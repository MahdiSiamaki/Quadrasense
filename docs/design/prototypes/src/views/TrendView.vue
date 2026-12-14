<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import TextField from '@/design-system/TextField.vue'
import PlanningTrendChart from '@/features/planning/PlanningTrendChart.vue'
import { formatCompact, formatFull, formatPercent, formatSequenceBoth } from '@/lib/format'
import Frame from '../parts/Frame.vue'
import RuleTrend from '../parts/RuleTrend.vue'
import { CHANGED, daily, ESIM, points, SUNSET } from '../trend'
import { l, persian, stage } from '../useStage'

/**
 * Fault F10: Network planning's eSIM and 2G/3G sunset views, where the counting method changed between two deliveries.
 * `esim` and `sunset` are the two charts it touches. `first` is the day after a change, when the new method has counted one
 * delivery. `older` is the page with an older delivery chosen, whose figures have the same fault as the chart.
 *
 * The product's page goes on below the charts with who holds what, and the numbers. They do not change and are not drawn.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const tab = ref<'esim' | 'sunset'>(stage.page === 'sunset' ? 'sunset' : 'esim')
const rows = computed(() => (tab.value === 'esim' ? ESIM : SUNSET).slice(0, stage.page === 'first' ? -1 : undefined))
const through = computed(() => rows.value.at(-1)!.date)

/** Each class: its key and colour, and how many bindings and handsets its numbers have. */
const CLASSES = {
  esim: [
    { key: 'capable', label: 'service.planningAnESIMCapableHandset', color: '--viz-1', bindings: 1.31, handsets: 1.02 },
    { key: 'not-capable', label: 'service.planningNoESIMCapableHandsetEveryOneKnown', color: '--viz-5', bindings: 1.548643, handsets: 1.09 },
    { key: 'not-stated', label: 'service.planningNotStatedForAtLeastOneHandset', color: '--viz-null', bindings: 1.8, handsets: 1.27 },
  ],
  sunset: [
    { key: 'ready-lte', label: 'service.planningReadyLTEOr5G', color: '--viz-3', bindings: 1.631, handsets: 1.109 },
    { key: 'ready-lpwan', label: 'service.planningReadyLTEMNBIoTOnly', color: '--viz-2', bindings: 1.056, handsets: 1.032 },
    { key: 'exposed', label: 'service.planningExposed2G3GOnly', color: '--viz-6', bindings: 1.082, handsets: 1.023 },
    { key: 'not-assessable', label: 'service.planningNotAssessable', color: '--viz-null', bindings: 1.535, handsets: 1.248 },
  ],
}
const series = computed(() => CLASSES[tab.value].map((c) => ({ ...c, label: t(c.label) })))
const keys = computed(() => series.value.map((s) => s.key))

const delivery = ref(stage.page === 'older' ? '2026-10-12' : through.value)
const chosen = computed(() => rows.value.find((r) => r.date === delivery.value) ?? rows.value.at(-1)!)
const older = computed(() => !chosen.value.newer)
const numbers = computed(() => chosen.value.newer ?? chosen.value.older!)
const total = computed(() => numbers.value.reduce((sum, v) => sum + v, 0))
const cards = computed(() =>
  series.value.map((s, i) => {
    const count = numbers.value[i]!
    const near = (factor: number) => Math.round((count * factor) / 100) * 100
    return { ...s, count, share: formatPercent((100 * count) / total.value), bindings: near(s.bindings), handsets: near(s.handsets) }
  }),
)
/** The class the page opens on: capable handsets, or the exposed ones. */
const at = ref({ esim: 0, sunset: 2 })
const reasons = computed(() => {
  const count = numbers.value[3] ?? 0
  const first = Math.round((count * 0.67) / 100) * 100
  return [[t('service.planningATACTheGSMACatalogueDoesNotHold'), first], [t('service.planningAModelWhoseRecordListsNoBand'), count - first]] as Array<[string, number]>
})
const inside = computed(() => [[t('screens.planning.gsm2GOnlyStrandedByA2G'), 7_010_500], [t('screens.planning.holdingAnIoTM2MDevice'), 2_560_800], [t('screens.planning.handsetsAssessedThroughTheirDualSIMPartner'), 21]] as Array<[string, number]>)

const trend = computed(() => points(rows.value, keys.value))
const MODELS = {
  esim: [[5_100_000, 6_400_000], [72_300_000, 79_980_000], [11_600_000, 10_900_000]],
  sunset: [[72_900_000, 83_600_000], [12_000, 13_000], [13_900_000, 13_600_000], [69_000, 66_000]],
} as Record<string, Array<[number, number]>>
/** Per model, so the method of counting numbers does not touch it: one line from end to end. */
const beside = computed(() => daily(keys.value, through.value, MODELS[tab.value]!).map((p) => ({ ...p, newer: p.values })))

const tabs = computed(() =>
  [['sunset', 'label2g3GSunset'], ['bands', 'bandsAnd5G'], ['esim', ''], ['lifecycle', 'lifecycle'], ['iot', 'iotFleet'], ['ntn', 'satellite']].map(([value, key]) => ({ value: value!, label: key ? t(`screens.planning.${key}`) : 'eSIM' })),
)
/** Only the two views the change touches are drawn. */
const choose = (next: string) => (next === 'esim' || next === 'sunset') && (tab.value = next)

/** How far the method alone moved the figures, from the delivery that was counted both ways. */
const moved = computed(() => {
  const both = rows.value.find((r) => r.older && r.newer)!
  const by = both.newer!.map((v, i) => v - both.older![i]!)
  const i = by.indexOf(Math.max(...by))
  return { count: formatCompact(by[i]!), label: series.value[i]!.label }
})

/** Where the older method put a number that has a row with no handset beside a real one. */
const before = computed(() =>
  tab.value === 'esim'
    ? l(`A number with such a row beside a known handset was “${series.value.at(-1)!.label}”.`, `شماره‌ای که چنین ردیفی در کنار یک گوشی شناخته‌شده داشت، در ردهٔ «${series.value.at(-1)!.label}» قرار می‌گرفت.`)
    : l('A number with such a row beside a 2G or 3G handset was in none of these classes.', 'شماره‌ای که چنین ردیفی در کنار یک گوشی 2G یا 3G داشت، در هیچ‌یک از این رده‌ها نبود.'),
)

// A canvas keeps the typeface it was drawn with, so the charts wait for the Persian one. Then the page moves down to them:
// `scrollIntoView` would also move the review page around this one.
const ready = ref(false)
const charts = ref<HTMLElement | null>(null)
onMounted(async () => {
  if (persian.value) await document.fonts.load('13px Vazirmatn', 'فارسی')
  ready.value = true
  await nextTick()
  if (stage.page !== 'older' && charts.value) scrollTo(0, charts.value.getBoundingClientRect().bottom + scrollY + 24 - innerHeight)
})
</script>

<template>
  <Frame current="planning" bar :crumbs="[t('nav.planning')]" :through="through">
    <div class="flex flex-col gap-5">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight">{{ t('pages.planning') }}</h1>
          <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">{{ t('screens.planning.whatTheHandsetsOnTheNetworkCan') }}</p>
        </div>
        <span class="tabular rounded-full border px-2.5 py-1 text-xs text-[var(--c-text-secondary)]">{{ l('GSMA version 12 · 210,000 models', 'نسخهٔ GSMA ۱۲ · ۲۱۰٬۰۰۰ مدل') }}</span>
      </header>
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">{{ t('screens.planning.delivery') }}<select v-model="delivery" class="h-9 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 text-sm text-[var(--c-text)]"><option v-for="r in [...rows].reverse()" :key="r.date" :value="r.date">{{ formatSequenceBoth(r.sequence, r.date) }}</option></select></label>
        <TextField model-value="" :label="t('dashboard.lens.filters.vendor')" :placeholder="t('dashboard.widget.options.any')" class="w-40" />
        <TextField model-value="" :label="t('risk.columns.model')" :placeholder="t('dashboard.widget.options.any')" class="w-48" />
        <TextField model-value="" :label="t('dashboard.lens.filters.deviceType')" :placeholder="t('dashboard.widget.options.any')" class="w-40" />
        <Button size="sm">{{ t('actions.apply') }}</Button>
      </div>
      <SegmentedControl :model-value="tab" class="w-fit" tabs :options="tabs" :label="t('screens.planning.planningView')" @update:model-value="choose" />

      <section class="flex flex-col gap-4">
        <!-- The same fault in words. Inside these two views: the other four count by the model or by the handset, which did not change. -->
        <p v-if="older && !today" role="status" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-sm text-[var(--c-text)]">
          {{ l('The figures of this delivery follow the counting method used before', 'ارقام این تحویل به روش شمارش پیش از') }} <DateText :value="CHANGED" />{{ l('. Do not compare them with later deliveries.', ' به دست آمده‌اند. آن‌ها را با تحویل‌های بعدی مقایسه نکنید.') }}
        </p>
        <div class="grid gap-3" :class="tab === 'esim' ? 'grid-cols-3' : 'grid-cols-4'">
          <button v-for="(c, i) in cards" :key="c.key" type="button" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)]" :class="i === at[tab] ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''" :aria-pressed="i === at[tab]" @click="at[tab] = i">
            <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]"><span class="size-2 rounded-full" :style="{ background: `var(${c.color})` }" aria-hidden="true" />{{ c.label }}</p>
            <p class="tabular mt-1 text-2xl font-semibold">{{ formatFull(c.count) }}</p>
            <p class="tabular text-2xs text-[var(--c-text-muted)]">{{ c.share }} {{ t('screens.planning.ofNumbers') }} {{ formatFull(c.bindings) }} {{ t('screens.planning.bindings') }}{{ formatFull(c.handsets) }} {{ t('dashboard.form.units.handsets') }}</p>
          </button>
        </div>

        <template v-if="tab === 'esim'">
          <p class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.planning.notStatedIsMostlyOlderHandsetsGSMA') }}</p>
          <div class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
            <p class="font-medium">eSIM-capable handset on a physical SIM{{ t('screens.planning.noData') }}</p>
            <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ t('service.planningNothingInTheOperatorSFilesSaysWhether') }}</p>
          </div>
        </template>
        <div v-else class="grid grid-cols-2 gap-3">
          <Card :title="t('screens.planning.notAssessableByReason')" :subtitle="t('screens.planning.theFirstReasonThatAppliesToEach')">
            <div v-for="[name, count] in reasons" :key="name" class="tabular flex justify-between border-b py-1.5 text-xs last:border-0"><span>{{ name }}</span><span>{{ formatFull(count) }} <span class="ms-4 text-[var(--c-text-muted)]">{{ formatPercent((100 * count) / total) }}</span></span></div>
          </Card>
          <Card :title="t('screens.planning.insideTheExposedClass')">
            <dl class="flex flex-col gap-1.5 text-xs"><div v-for="[name, count] in inside" :key="name" class="flex justify-between gap-4"><dt class="text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="tabular">{{ formatFull(count) }}</dd></div></dl>
          </Card>
        </div>

        <!-- Drawn again for another theme: a canvas keeps the colours it was drawn with. -->
        <div v-if="ready" ref="charts" :key="stage.theme" class="grid grid-cols-2 gap-3">
          <Card :title="t('screens.planning.numbersByClassPerPlanningRun')" :subtitle="tab === 'sunset' ? t('screens.planning.onePointPerDeliveryARunWas') : undefined">
            <PlanningTrendChart v-if="today" :points="trend" :series="series" :unit="t('risk.rules.SharedImeiNumbers30.unit')" />
            <template v-else>
              <RuleTrend :points="trend" :series="series" :unit="t('risk.rules.SharedImeiNumbers30.unit')" :show="stage.v === 'b' ? 'gap' : stage.v === 'c' ? 'new' : 'both'" />
              <p class="mt-2 text-xs leading-relaxed text-pretty text-[var(--c-text-secondary)]">
                <template v-if="stage.v === 'c'">{{ l('Deliveries before', 'تحویل‌های پیش از') }} <DateText :value="CHANGED" /> {{ l('were counted by another method and are not shown.', 'به روش دیگری شمرده شده‌اند و نمایش داده نمی‌شوند.') }}</template>
                <template v-else>
                  {{ l('From', 'از') }} <DateText :value="CHANGED" /> {{ l('numbers are counted by a new method.', 'روش شمارش عوض شده است.') }}
                  <template v-if="stage.v === 'a'">{{ l(`That delivery was counted both ways: the new method puts ${moved.count} more numbers in “${moved.label}”. The difference comes from the counting, not from the network.`, `آن تحویل به هر دو روش شمرده شده است: روش جدید ${moved.count} شمارهٔ بیشتر در ردهٔ «${moved.label}» می‌گذارد. این اختلاف از روش شمارش است، نه از شبکه.`) }}</template>
                  <template v-else>{{ l('The lines stop before it and start again: compare points on the same side of the gap.', 'خط‌ها پیش از آن تمام و از نو آغاز می‌شوند: فقط نقطه‌های یک سمت این فاصله را با هم مقایسه کنید.') }}</template>
                </template>
              </p>
            </template>
          </Card>
          <Card :title="t(tab === 'esim' ? 'screens.planning.bindingsOnESIMCapableModelsPerDelivery' : 'screens.planning.bindingsOnEachModelClassPerDelivery')" :subtitle="t(tab === 'esim' ? 'screens.planning.perModelUnderTodaySCatalogueBindings' : 'screens.planning.perModelFromTheDashboardSOwn')">
            <PlanningTrendChart v-if="today" :points="beside" :series="series" :unit="t('units.bindings')" />
            <!-- It fills its card, so the two end together. -->
            <div v-else class="relative h-full min-h-64"><RuleTrend class="absolute inset-0" height="100%" :points="beside" :series="series" :unit="t('units.bindings')" /></div>
          </Card>
        </div>
      </section>

      <details class="rounded-[var(--radius-md)] border px-4 py-3 text-xs text-[var(--c-text-secondary)]">
        <summary class="cursor-pointer font-medium text-[var(--c-text)]">{{ t('screens.planning.howTheseAreCounted') }}</summary>
        <ul class="mt-2 list-disc space-y-1 ps-5">
          <li>{{ t('screens.planning.aNumberSClassIsDecidedBy') }}</li>
          <li v-if="!today">{{ l('Before', 'پیش از') }} <DateText :value="CHANGED" />{{ l(', a row that names no handset counted too. ', ' ردیفی که گوشی ندارد هم به حساب می‌آمد. ') }}{{ before }}</li>
          <li>{{ t('screens.planning.handsetsAreDistinctIMEIsCountedWithHyperLogLog') }}</li>
        </ul>
      </details>
    </div>
  </Frame>
</template>
