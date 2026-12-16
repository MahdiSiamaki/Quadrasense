<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import NavIcon from '@/design-system/NavIcon.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import TextField from '@/design-system/TextField.vue'
import { articles, glossary, modules, openArticle, search } from '../articles'
import { calendarOf } from '../calendars'
import Field from '../parts/Field.vue'
import Frame from '../parts/Frame.vue'
import HelpTip from '../parts/HelpTip.vue'
import Icon from '../parts/Icon.vue'
import Notice from '../parts/Notice.vue'
import PageHeader from '../parts/PageHeader.vue'
import Search from '../parts/Search.vue'
import Select from '../parts/Select.vue'
import { l, n, stage } from '../useStage'

/**
 * Proposal 5. "context": Network planning, the page with the most prose, as it is and with its explanations moved one
 * step away. "center": the place they move to, and the two ways in, by search and by module.
 */
const { t } = useI18n()
const today = computed(() => stage.v === 'today')
const page = computed(() => stage.page || 'context')

const tabs = computed(() =>
  [['sunset', 'label2g3GSunset'], ['bands', 'bandsAnd5G'], ['esim', ''], ['lifecycle', 'lifecycle'], ['iot', 'iotFleet'], ['ntn', 'satellite']].map(([id, key]) => ({ id: id!, label: key ? t(`screens.planning.${key}`) : 'eSIM' })),
)
const tab = ref('sunset')
const classes = computed(() => [
  { name: t('service.planningReadyLTEOr5G'), color: 'var(--c-success)', numbers: 54_210_400, share: l('86.9%', '۸۶٫۹٪'), bindings: 88_400_200, handsets: 60_100_900 },
  { name: t('service.planningReadyLTEMNBIoTOnly'), color: 'var(--c-accent)', numbers: 12_400, share: l('<0.1%', '<۰٫۱٪'), bindings: 13_100, handsets: 12_800 },
  { name: t('service.planningExposed2G3GOnly'), color: 'var(--c-danger)', numbers: 8_120_300, share: l('13.0%', '۱۳٫۰٪'), bindings: 8_790_100, handsets: 8_310_700 },
  { name: t('service.planningNotAssessable'), color: 'var(--c-text-muted)', numbers: 43_200, share: l('0.1%', '۰٫۱٪'), bindings: 66_300, handsets: 53_900 },
])
const chosen = ref(2)
const reasons = computed(() => [[t('service.planningATACTheGSMACatalogueDoesNotHold'), 28_900, l('0.1%', '۰٫۱٪')], [t('service.planningAModelWhoseRecordListsNoBand'), 14_300, l('<0.1%', '<۰٫۱٪')]] as Array<[string, number, string]>)
const inside = computed(() => [[t('screens.planning.gsm2GOnlyStrandedByA2G'), 7_010_500], [t('screens.planning.holdingAnIoTM2MDevice'), 2_560_800], [t('screens.planning.handsetsAssessedThroughTheirDualSIMPartner'), 21]] as Array<[string, number]>)
const delivery = ref('247')
/** Counted before the method changed (F10): its figures may not be compared with later ones, and the page says so. */
const older = computed(() => delivery.value === '245')
const vendor = ref('')
const model = ref('')
const type = ref('')
const day = computed(() => calendarOf(stage.lang).read('2026-12-12'))

// The Help Center.
const words = ref('')
const found = computed(() => search(words.value))
const reading = ref('')
const article = computed(() => articles.value.find((a) => a.id === reading.value))
const ofModule = (id: string) => articles.value.filter((a) => a.module === id)
const misread = computed(() => articles.value.flatMap((a) => a.parts.filter((p) => p.id === 'misread').map((p) => ({ article: a, line: p.text[0]! }))))
function openModule(id: string) {
  reading.value = ofModule(id)[0]?.id ?? ''
}
const toPart = (id: string) => document.getElementById(`part-${id}`)?.scrollIntoView()
</script>

<template>
  <!-- ============ The page with the most prose, today ============ -->
  <Frame v-if="page === 'context' && today" current="planning" bar :crumbs="[t('nav.planning')]">
    <div class="flex flex-col gap-5">
      <header class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-xl font-semibold tracking-tight">{{ t('pages.planning') }}</h1>
          <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">{{ t('screens.planning.whatTheHandsetsOnTheNetworkCan') }}</p>
        </div>
        <span class="tabular rounded-full border px-2.5 py-1 text-xs text-[var(--c-text-secondary)]">{{ l('GSMA version 12 · 210,000 models', 'نسخهٔ GSMA ۱۲ · ۲۱۰٬۰۰۰ مدل') }}</span>
      </header>
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1 text-xs text-[var(--c-text-secondary)]">{{ t('screens.planning.delivery') }}<select class="h-9 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 text-sm text-[var(--c-text)]"><option>{{ day }}</option></select></label>
        <TextField v-model="vendor" :label="t('dashboard.lens.filters.vendor')" :placeholder="t('dashboard.widget.options.any')" class="w-40" />
        <TextField v-model="model" :label="t('risk.columns.model')" :placeholder="t('dashboard.widget.options.any')" class="w-48" />
        <TextField v-model="type" :label="t('dashboard.lens.filters.deviceType')" :placeholder="t('dashboard.widget.options.any')" class="w-40" />
        <Button size="sm">{{ t('actions.apply') }}</Button>
      </div>
      <SegmentedControl v-model="tab" class="w-fit" tabs :options="tabs.map((x) => ({ value: x.id, label: x.label }))" :label="t('screens.planning.planningView')" />
      <div data-first class="grid grid-cols-4 gap-3">
        <button v-for="(c, i) in classes" :key="c.name" type="button" class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start" :class="i === chosen ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''" @click="chosen = i">
          <p class="flex items-center gap-2 text-xs text-[var(--c-text-secondary)]"><span class="size-2 rounded-full" :style="{ background: c.color }" />{{ c.name }}</p>
          <p class="tabular mt-1 text-2xl font-semibold">{{ n(c.numbers) }}</p>
          <p class="tabular mt-0.5 text-2xs text-[var(--c-text-muted)]">{{ c.share }} {{ t('screens.planning.ofNumbers') }} {{ n(c.bindings) }} {{ t('screens.planning.bindings') }}{{ n(c.handsets) }} {{ t('dashboard.form.units.handsets') }}</p>
        </button>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <Card :title="t('screens.planning.notAssessableByReason')" :subtitle="t('screens.planning.theFirstReasonThatAppliesToEach')">
          <div v-for="[name, count, share] in reasons" :key="name" class="tabular flex justify-between border-b py-1.5 text-xs last:border-0"><span>{{ name }}</span><span>{{ n(count) }} <span class="ms-4 text-[var(--c-text-muted)]">{{ share }}</span></span></div>
        </Card>
        <Card :title="t('screens.planning.insideTheExposedClass')">
          <dl class="flex flex-col gap-1.5 text-xs"><div v-for="[name, count] in inside" :key="name" class="flex justify-between gap-4"><dt class="text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="tabular">{{ n(count) }}</dd></div></dl>
          <div class="mt-3 border-t pt-3 text-xs"><p class="font-medium">VoLTE{{ t('screens.planning.noData') }}</p><p class="mt-0.5 text-[var(--c-text-secondary)]">{{ l('The GSMA catalogue has no VoLTE field: its IMS columns describe emergency calling, and the band text mentions VoLTE for a handful of models. A handset with LTE is not shown to have VoLTE, so voice after a 3G switch-off cannot be assessed from this data.', t('service.planningTheGSMACatalogueHasNoVoLTEFieldIts')) }}</p></div>
        </Card>
      </div>
      <details open class="rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-4 py-3 text-xs text-[var(--c-text-secondary)]">
        <summary class="cursor-pointer font-medium text-[var(--c-text)]">{{ t('screens.planning.howTheseAreCounted') }}</summary>
        <ul class="mt-2 flex list-disc flex-col gap-1 ps-5">
          <li><strong>{{ t('screens.planning.aNumber') }}</strong> {{ t('screens.planning.isAnMSISDNA') }} <strong>{{ t('dashboard.page.bindingTerm') }}</strong> {{ t('screens.planning.isOneNumberOneSIMAndOne') }} <strong>{{ t('dashboard.cards.risk.deviceTypes.basis.handset') }}</strong> {{ t('screens.planning.isAnIMEIADualSIMPhone') }}</li>
          <li><strong>{{ t('screens.users.active2') }}</strong> {{ t('screens.planning.meansTheOperatorSLastEventFor') }}</li>
          <li>{{ t('screens.planning.everyShareIsOfTheNumbersHolding') }} {{ n(62_386_300) }}.</li>
          <li>{{ t('screens.planning.aNumberSClassIsDecidedBy') }}</li>
          <li>{{ t('screens.planning.handsetsAreDistinctIMEIsCountedWithHyperLogLog') }}</li>
        </ul>
      </details>
    </div>
  </Frame>

  <!-- ============ The same page, its explanations one step away ============ -->
  <Frame v-else-if="page === 'context'" current="planning">
    <template #header>
      <PageHeader v-model:tab="tab" :title="t('pages.planning')" article="planning" fresh :tabs="tabs">
        <template #actions><span class="tabular text-xs text-[var(--c-text-secondary)]">{{ l('GSMA version 12', 'نسخهٔ GSMA ۱۲') }}</span></template>
      </PageHeader>
    </template>
    <div class="flex flex-col gap-5">
      <section class="grid grid-cols-4 items-end gap-3 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4" :aria-label="l('Filters', 'فیلترها')">
        <Field v-slot="{ id }" :label="t('screens.planning.delivery')"><Select :id="id" v-model="delivery" :options="[{ value: '247', label: day }, { value: '246', label: calendarOf(stage.lang).read('2026-11-12') }, { value: '245', label: calendarOf(stage.lang).read('2026-10-12') }]" /></Field>
        <Field v-slot="{ id }" :label="t('dashboard.lens.filters.vendor')"><Search :id="id" v-model="vendor" :placeholder="t('logs.any')" /></Field>
        <Field v-slot="{ id }" :label="t('risk.columns.model')"><Search :id="id" v-model="model" :placeholder="t('logs.any')" /></Field>
        <Field v-slot="{ id }" :label="t('dashboard.lens.filters.deviceType')"><Select :id="id" v-model="type" :options="[{ value: '', label: t('logs.any') }, { value: 's', label: 'Smartphone' }, { value: 'm', label: 'Modem' }]" /></Field>
      </section>
      <Notice v-if="older">{{ l(`The figures of this delivery follow the counting method used before ${calendarOf('en').read('2026-11-12')}. Do not compare them with later deliveries.`, `ارقام این تحویل به روش شمارش پیش از ${calendarOf('fa').read('2026-11-12')} به دست آمده‌اند. آن‌ها را با تحویل‌های بعدی مقایسه نکنید.`) }}</Notice>
      <div data-first class="grid grid-cols-4 gap-3" role="radiogroup" :aria-label="l('Class shown below', 'رده‌ای که پایین نشان داده می‌شود')">
        <div v-for="(c, i) in classes" :key="c.name" class="relative rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 hover:border-[var(--c-border-strong)]" :class="i === chosen ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ''">
          <button type="button" role="radio" :aria-checked="i === chosen" :aria-label="c.name" class="absolute inset-0 rounded-[var(--radius-lg)]" @click="chosen = i" />
          <div class="flex items-center gap-2 text-sm"><span class="size-2 rounded-full" :style="{ background: c.color }" /><span class="min-w-0 flex-1 truncate">{{ c.name }}</span>
            <HelpTip class="z-1" article="planning" :part="i === 3 ? 'misread' : 'how'" :label="c.name" :text="i === 3 ? l('Nothing in the catalogue says. It is not counted as exposed or ready.', 'کاتالوگ اطلاعی ندارد. این موارد نه آماده شمرده می‌شوند و نه در معرض قطع.') : i === 2 ? l('No active handset of the number supports LTE or 5G. A switch-off would cut it off.', 'هیچ‌یک از گوشی‌های فعال این شماره LTE یا 5G ندارد و با خاموشی شبکه قطع می‌شود.') : l('One active handset with it is enough for the number to count as ready.', 'وجود یک گوشی فعال با این قابلیت برای آمادگی شماره کافی است.')" />
          </div>
          <p class="mt-1 flex items-baseline gap-2"><span class="tabular text-2xl font-semibold">{{ n(c.numbers) }}</span><span class="tabular text-sm text-[var(--c-text-secondary)]">{{ c.share }}</span></p>
          <p class="text-xs text-[var(--c-text-secondary)]">{{ l('numbers', 'شماره') }}</p>
          <p class="tabular mt-2 border-t pt-2 text-xs text-[var(--c-text-secondary)]"><span class="whitespace-nowrap">{{ n(c.bindings) }} {{ l('bindings', 'پیوند') }}</span> · <span class="whitespace-nowrap">{{ n(c.handsets) }} {{ t('dashboard.form.units.handsets') }} {{ l('(estimated)', '(تخمینی)') }}</span></p>
        </div>
      </div>
      <Notice>
        {{ l('Voice after a 3G switch-off cannot be assessed: the GSMA catalogue does not state VoLTE.', 'وضعیت تماس صوتی پس از خاموشی 3G قابل ارزیابی نیست: کاتالوگ GSMA اطلاعات VoLTE ندارد.') }}
        <template #action><button type="button" class="h-6 min-w-8 rounded-[var(--radius-sm)] px-1 text-xs font-medium whitespace-nowrap text-[var(--c-accent)] hover:underline" @click="openArticle = { id: 'planning', part: 'limits' }">{{ l('Why', 'چرا') }}</button></template>
      </Notice>
      <div class="grid grid-cols-2 gap-5">
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="flex min-h-11 items-center gap-1.5 border-b px-4 text-sm font-semibold">{{ t('screens.planning.insideTheExposedClass') }}</h2>
          <dl class="divide-y px-4 text-sm"><div v-for="[name, count] in inside" :key="name" class="flex min-h-10 items-center justify-between gap-4"><dt class="text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="tabular">{{ n(count) }}</dd></div></dl>
        </section>
        <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]">
          <h2 class="flex min-h-11 items-center gap-1.5 border-b px-4 text-sm font-semibold">{{ t('screens.planning.notAssessableByReason') }}<HelpTip article="planning" part="misread" :label="t('screens.planning.notAssessableByReason')" :text="l('The first reason that applies to each number.', 'نخستین دلیل برای هر شماره.')" /></h2>
          <dl class="divide-y px-4 text-sm"><div v-for="[name, count, share] in reasons" :key="name" class="flex min-h-10 items-center justify-between gap-4"><dt class="text-[var(--c-text-secondary)]">{{ name }}</dt><dd class="tabular">{{ n(count) }} <span class="ms-3 inline-block w-12 text-end text-[var(--c-text-muted)]">{{ share }}</span></dd></div></dl>
        </section>
      </div>
      <p class="flex items-center gap-1.5 text-xs text-[var(--c-text-secondary)]"><span>{{ l('Shares are of the', 'مبنای سهم‌ها') }} <b class="tabular font-medium">{{ n(62_386_300) }}</b> {{ l('numbers holding a handset.', 'شمارهٔ دارای گوشی است.') }}</span><button type="button" class="h-6 font-medium text-[var(--c-accent)] hover:underline" @click="openArticle = { id: 'planning', part: 'how' }">{{ t('screens.planning.howTheseAreCounted') }}</button></p>
    </div>
  </Frame>

  <!-- ============ Help, today ============ -->
  <Frame v-else-if="today" current="help" bar :crumbs="[t('nav.help'), t('pages.helpNumbers')]">
    <div class="flex gap-8">
      <aside class="w-56 shrink-0"><h1 class="mb-5 text-xl font-semibold tracking-tight">{{ t('nav.help') }}</h1>
        <div v-for="[group, items] in [[l('Guides', 'راهنماها'), ['helpImporting', 'helpNumbers']], [l('Integration API', 'API یکپارچه‌سازی'), ['helpConnecting', 'helpApi']]] as Array<[string, string[]]>" :key="group" class="mb-5">
          <p class="mb-1.5 px-2.5 text-2xs font-semibold tracking-wider text-[var(--c-text-muted)] uppercase">{{ group }}</p>
          <a v-for="item in items" :key="item" href="#" class="block rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm font-medium" :class="item === 'helpNumbers' ? 'bg-[var(--c-surface-sunken)]' : 'text-[var(--c-text-secondary)]'" @click.prevent>{{ t(`pages.${item}`) }}</a>
        </div>
      </aside>
      <section data-first class="max-w-3xl flex-1"><h2 class="text-lg font-semibold">{{ t('pages.helpNumbers') }}</h2>
        <p class="mt-1 text-sm text-[var(--c-text-secondary)]">{{ l('Bindings, subscribers and handsets; estimates; what “not stated” means; which days are missing.', 'پیوند، مشترک و گوشی؛ تخمین‌ها؛ معنای «ذکر نشده»؛ روزهای جاافتاده.') }}</p>
        <div v-for="a in ofModule('counting')" :key="a.id" class="mt-6"><h3 class="text-sm font-semibold">{{ a.title }}</h3><p v-for="line in [a.short, ...a.parts.flatMap((p) => p.text)]" :key="line" class="mt-1.5 text-sm text-[var(--c-text-secondary)]">{{ line }}</p></div>
      </section>
    </div>
  </Frame>

  <!-- ============ The Help Center ============ -->
  <Frame v-else current="help">
    <template #header><PageHeader :title="article ? article.title : l('Help Center', 'مرکز راهنما')" :parent="article ? l('Help Center', 'مرکز راهنما') : undefined" @click="($event.target as HTMLElement).closest('nav') && (reading = '')" /></template>

    <div v-if="article" class="grid grid-cols-[13rem_minmax(0,44rem)_11rem] gap-10" data-first>
      <nav :aria-label="l('Articles of this topic', 'مقاله‌های این موضوع')" class="sticky top-[calc(var(--header-h)+1.25rem)] flex flex-col gap-0.5 self-start">
        <p class="px-2.5 pb-1 text-xs font-medium text-[var(--c-text-muted)]">{{ modules.find((m) => m.id === article!.module)?.title }}</p>
        <a v-for="a in ofModule(article.module)" :key="a.id" href="#" class="flex min-h-8 items-center rounded-[var(--radius-md)] px-2.5 text-sm font-medium aria-[current=page]:bg-[var(--c-surface-sunken)]" :class="a.id === reading ? '' : 'text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)]'" :aria-current="a.id === reading ? 'page' : undefined" @click.prevent="reading = a.id">{{ a.title }}</a>
      </nav>
      <article class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-8 py-7">
        <p class="text-base leading-relaxed text-pretty">{{ article.short }}</p>
        <section v-for="p in article.parts" :id="`part-${p.id}`" :key="p.id" class="mt-7"><h2 class="text-base font-semibold">{{ p.title }}</h2><p v-for="line in p.text" :key="line" class="mt-2 text-sm leading-relaxed text-pretty text-[var(--c-text-secondary)]">{{ line }}</p></section>
      </article>
      <nav :aria-label="l('On this page', 'در این صفحه')" class="sticky top-[calc(var(--header-h)+1.25rem)] self-start text-sm"><p class="pb-1 text-xs font-medium text-[var(--c-text-muted)]">{{ l('On this page', 'در این صفحه') }}</p><a v-for="p in article.parts" :key="p.id" :href="`#part-${p.id}`" class="flex min-h-7 items-center text-[var(--c-text-secondary)] hover:text-[var(--c-text)]" @click.prevent="toPart(p.id)">{{ p.title }}</a></nav>
    </div>

    <div v-else class="mx-auto flex max-w-6xl flex-col gap-5">
      <div data-first class="mx-auto w-full max-w-2xl pt-4">
        <Search v-model="words" class="[&_input]:h-11 [&_input]:text-base" :label="l('Search help', 'جست‌وجو در راهنما')" :placeholder="l('Search: binding, threshold, estimated…', 'جست‌وجو: پیوند، آستانه، تخمینی…')" />
      </div>
      <section v-if="words.trim()" aria-live="polite" class="mx-auto w-full max-w-2xl">
        <p class="mb-2 text-sm text-[var(--c-text-secondary)]">{{ found.length ? l(`${n(found.length)} articles`, `${n(found.length)} مقاله`) : l('Nothing found. Try one word, such as “threshold”.', 'چیزی پیدا نشد. یک واژه را امتحان کنید، مانند «آستانه».') }}</p>
        <ul class="divide-y overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--c-surface)]" :class="found.length ? '' : 'hidden'">
          <li v-for="f in found" :key="f.article.id"><button type="button" class="block w-full px-4 py-3 text-start hover:bg-[var(--c-surface-hover)]" @click="reading = f.article.id"><span class="flex items-center gap-2 text-sm font-medium">{{ f.article.title }}<span v-if="f.part" class="text-xs font-normal text-[var(--c-text-muted)]">{{ f.part.title }}</span></span><span class="mt-0.5 line-clamp-2 text-sm text-[var(--c-text-secondary)]">{{ f.line }}</span></button></li>
        </ul>
      </section>
      <template v-else>
        <section class="grid grid-cols-4 gap-3" :aria-label="l('Topics', 'موضوع‌ها')">
          <button v-for="m in modules" :key="m.id" type="button" class="flex flex-col gap-1.5 rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-4 text-start transition-colors hover:border-[var(--c-border-strong)] hover:bg-[var(--c-surface-hover)]" @click="openModule(m.id)"><span class="flex items-center gap-2.5 text-sm font-semibold"><Icon v-if="m.mark" :name="m.mark" :size="18" class="text-[var(--c-accent)]" /><NavIcon v-else-if="m.icon" :name="m.icon" :size="18" class="text-[var(--c-accent)]" />{{ m.title }}</span><span class="text-sm text-pretty text-[var(--c-text-secondary)]">{{ m.text }}</span></button>
        </section>
        <div class="grid grid-cols-2 gap-5">
          <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ l('Easily misread', 'برداشت‌های نادرست رایج') }}</h2><ul class="divide-y"><li v-for="m in misread" :key="m.article.id"><button type="button" class="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-start text-sm hover:bg-[var(--c-surface-hover)]" @click="reading = m.article.id"><span class="flex-1 text-pretty">{{ m.line }}</span><Icon name="next" :size="14" class="text-[var(--c-text-muted)] rtl:-scale-x-100" /></button></li></ul></section>
          <section class="rounded-[var(--radius-lg)] border bg-[var(--c-surface)]"><h2 class="border-b px-4 py-2.5 text-sm font-semibold">{{ l('Words', 'واژه‌ها') }}</h2><dl class="divide-y"><div v-for="[word, meaning] in glossary" :key="word" class="grid min-h-10 grid-cols-[8rem_1fr] items-center gap-3 px-4 py-2 text-sm"><dt class="font-medium">{{ word }}</dt><dd class="text-[var(--c-text-secondary)]">{{ meaning }}</dd></div></dl></section>
        </div>
      </template>
    </div>
  </Frame>
</template>
