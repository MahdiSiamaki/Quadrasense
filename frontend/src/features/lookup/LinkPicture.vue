<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLinkPicture, type PictureNode } from '@/api/relationships'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { caseNumber } from '@/features/cases/words'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'

/**
 * SIMs and handsets several steps out, as one picture (NF-05).
 *
 * A column for each step, read from the start outwards in the direction of the page, and a line for each binding between
 * two of them. Columns rather than a cloud: the same data always gives the same picture, a step is a place, and every name
 * stays readable. Each one is a button, so the keyboard walks it as a list. Where one has many, a few are drawn and the
 * rest are counted: a copied IMEI has thousands of SIMs, and a picture of thousands says nothing.
 */
const props = defineProps<{ identifier: string }>()
const emit = defineEmits<{ explore: [identifier: string] }>()
const { t } = useI18n()

const steps = ref<'1' | '2' | '3'>('2')
const STEPS = (['1', '2', '3'] as const).map((value) => ({ value, label: formatFull(Number(value)) }))
const picture = useLinkPicture()
const data = computed(() => picture.data.value)
const ask = () => picture.mutate({ identifier: props.identifier, steps: Number(steps.value) })
watch([() => props.identifier, steps], ask, { immediate: true })

const columns = computed(() => {
  const d = data.value
  if (!d) return []
  const last = Math.max(...d.nodes.map((n) => n.step), 0)
  return Array.from({ length: last + 1 }, (_, step) => ({
    step, nodes: d.nodes.filter((n) => n.step === step), folded: d.folded.filter((f) => f.step === step).map((f) => ({ ...f, name: d.nodes.find((n) => n.id === f.of) })),
  }))
})

// The lines are measured from the boxes as they are laid out, so they follow the text size, the density and the direction.
const box = useTemplateRef<HTMLElement>('box')
const boxes = new Map<string, HTMLElement>()
const keep = (id: string) => (el: unknown) => { if (el instanceof HTMLElement) boxes.set(id, el); else boxes.delete(id) }
const lines = ref<{ key: string; d: string; active: boolean }[]>([])
const size = ref({ w: 0, h: 0 })
function draw() {
  if (!box.value || !data.value) return
  size.value = { w: box.value.scrollWidth, h: box.value.scrollHeight }
  const drawn = [...data.value.links, ...data.value.folded.map((f) => ({ from: f.of, to: `+${f.of}`, active: false }))]
  lines.value = drawn.flatMap(({ from, to, active }) => {
    const [a, b] = [boxes.get(from), boxes.get(to)]
    if (!a || !b) return []
    const right = b.offsetLeft > a.offsetLeft
    const [x1, x2] = right ? [a.offsetLeft + a.offsetWidth, b.offsetLeft] : [a.offsetLeft, b.offsetLeft + b.offsetWidth]
    const [y1, y2] = [a.offsetTop + a.offsetHeight / 2, b.offsetTop + b.offsetHeight / 2]
    const middle = (x1 + x2) / 2
    return [{ key: `${from}>${to}`, active, d: `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}` }]
  })
}
watch(data, () => nextTick(draw))
let seen: ResizeObserver | undefined
onMounted(() => {
  seen = new ResizeObserver(draw)
  watch(box, (el, was) => { if (was) seen!.unobserve(was); if (el) seen!.observe(el) }, { immediate: true })
})
onBeforeUnmount(() => seen?.disconnect())

const masked = computed(() => data.value?.identifiers === 'Masked')
const ended = (n: PictureNode) => n.step > 0 && !data.value!.links.some((l) => l.active && (l.to === n.id || l.from === n.id))
const kindKey = (n: { kind: string }) => `dashboard.cards.risk.list.kind.${n.kind.toLowerCase()}`
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-2 text-sm">
      <span>{{ t('linkPicture.steps') }}</span>
      <SegmentedControl v-model="steps" :options="STEPS" :label="t('linkPicture.steps')" />
      <HelpTip article="explorer" :label="t('linkPicture.steps')" :text="t('linkPicture.stepsHelp')" />
      <span class="text-xs text-[var(--c-text-muted)]">{{ t('linkPicture.centre') }}</span>
    </div>
    <AsyncBoundary :is-loading="picture.isPending.value && !data" :is-error="picture.isError.value" :error="picture.error.value" min-height="16rem" @retry="ask">
      <div v-if="data" class="relative overflow-x-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)]" :class="{ 'opacity-60': picture.isPending.value }">
        <div ref="box" class="relative flex w-max min-w-full justify-between gap-16 p-4">
          <svg class="pointer-events-none absolute inset-0" :width="size.w" :height="size.h" aria-hidden="true">
            <path v-for="l in lines" :key="l.key" :d="l.d" fill="none" stroke-width="1.5" :stroke="l.active ? 'var(--c-accent)' : 'var(--c-border-strong)'" :stroke-dasharray="l.active ? undefined : '4 3'" />
          </svg>
          <section v-for="column in columns" :key="column.step" class="flex w-56 shrink-0 flex-col gap-2" :aria-label="column.step ? t('linkPicture.step', { n: formatFull(column.step) }) : t('linkPicture.start')">
            <h3 class="text-2xs font-medium text-[var(--c-text-muted)]">{{ column.step ? t('linkPicture.step', { n: formatFull(column.step) }) : t('linkPicture.start') }}</h3>
            <div class="flex flex-1 flex-col justify-center gap-2">
              <button
                v-for="n in column.nodes" :key="n.id" :ref="keep(n.id)" type="button" :disabled="masked || n.step === 0"
                class="relative w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 py-1.5 text-start enabled:hover:border-[var(--c-accent)] disabled:cursor-default"
                :class="n.step === 0 ? 'border-[var(--c-accent)] ring-1 ring-[var(--c-accent)]' : ended(n) ? 'border-dashed' : ''" @click="emit('explore', n.value)"
              >
                <span class="flex items-center justify-between gap-2 text-2xs text-[var(--c-text-muted)]">
                  <span>{{ t(kindKey(n)) }}<template v-if="ended(n)"> · {{ t('linkPicture.ended') }}</template></span>
                  <bdi v-if="n.caseId" dir="ltr" class="font-medium text-[var(--c-text)]">{{ caseNumber(n.caseId) }}</bdi>
                </span>
                <span class="tabular block text-sm font-medium"><IdentifierText :value="n.value" :kind="n.kind" /></span>
                <span v-if="n.number" class="tabular block text-2xs text-[var(--c-text-secondary)]"><IdentifierText :value="n.number" kind="msisdn" /></span>
                <bdi v-if="deviceName(n.brand, n.model)" class="truncate-name block! w-fit text-2xs text-[var(--c-text-secondary)]">{{ deviceName(n.brand, n.model) }}</bdi>
                <span v-if="n.pair" class="block text-2xs text-[var(--c-text-muted)]">{{ t('linkPicture.both') }}</span>
                <RiskLevelBadge v-if="n.level && n.level !== 'Observation'" :level="n.level" compact class="mt-1" />
              </button>
              <button
                v-for="f in column.folded" :key="`+${f.of}`" :ref="keep(`+${f.of}`)" type="button" :disabled="masked || !f.name"
                class="tabular relative w-full rounded-[var(--radius-md)] border border-dashed bg-[var(--c-surface-sunken)] px-3 py-1.5 text-start text-xs font-medium enabled:hover:border-[var(--c-accent)]"
                :title="f.name ? t('linkPicture.folded', { name: f.name.value }) : undefined" @click="f.name && emit('explore', f.name.value)"
              >{{ t(f.kind === 'Imsi' ? 'linkPicture.sims' : 'linkPicture.handsets', { n: formatFull(f.count) }, f.count) }}</button>
            </div>
          </section>
        </div>
      </div>
      <p v-if="data && data.nodes.length === 1" class="text-sm text-[var(--c-text-secondary)]">{{ t('linkPicture.alone') }}</p>
      <p v-else-if="data" class="text-xs text-[var(--c-text-muted)]">{{ t('linkPicture.limit', { n: formatFull(data.most) }) }}</p>
    </AsyncBoundary>
  </div>
</template>
