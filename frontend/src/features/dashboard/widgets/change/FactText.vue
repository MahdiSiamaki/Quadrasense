<script setup lang="ts">
import { computed } from 'vue'
import { I18nT } from 'vue-i18n'
import { RULE_TITLES } from '@/api/risk'
import type { ChangeFact } from '@/api/whatChanged'
import DateText from '@/design-system/DateText.vue'
import { useMayOpen } from '@/features/help/articles/mayOpen'
import { formatConjunction, formatDecimal, formatFull, formatPercent, formatSignedPercent, isolated } from '@/lib/format'

/** One thing that changed, as a sentence: on the dashboard with a link to the page that shows it, on paper without. */
const props = defineProps<{ fact: ChangeFact; linked?: boolean }>()
const mayOpen = useMayOpen()

const up = (n: number) => (n < 0 ? 'down' : 'up')
const message = computed(() => {
  const f = props.fact
  if (f.kind === 'population' || f.kind === 'maker') return `whatChanged.${f.kind}.${up(f.change)}`
  if (f.kind === 'model') return `whatChanged.model.${up(f.percent)}`
  if (f.kind === 'busyDay') return `whatChanged.${f.what}${f.flagged ? 'Flagged' : ''}`
  return `whatChanged.${f.kind}`
})
const link = computed(() => {
  const f = props.fact
  const to = f.kind === 'maker' ? `/?vendor=${encodeURIComponent(f.vendor)}` : f.kind === 'risk' ? '/risk' : f.kind === 'newModel' ? '/devices/new-models' : 'tac' in f ? `/devices/${f.tac}` : null
  return props.linked && to && mayOpen(to) ? to : null
})
const count = computed(() => {
  const f = props.fact
  return 'change' in f ? Math.abs(f.change) : 'handsets' in f ? f.handsets : 'count' in f ? f.count : 'entries' in f ? f.entries : 0
})
/** The figures of its sentence. A fact has some of them; its sentence names no other. */
const said = computed(() => {
  const f = props.fact
  return {
    percent: 'percent' in f ? (f.kind === 'model' ? formatSignedPercent(f.percent, 1) : formatPercent(Math.abs(f.percent), 2)) : '',
    total: 'total' in f ? formatFull(f.total) : '',
    share: 'share' in f ? formatPercent(f.share, 0) : '',
    models: 'models' in f ? formatConjunction(f.models.map(isolated)) : '',
    place: 'place' in f ? formatFull(f.place) : '',
    times: 'times' in f ? formatDecimal(f.times, 1) : '',
    part: 'ofRule' in f ? formatFull(f.ofRule) : '',
  }
})
const name = computed(() => {
  const f = props.fact
  return f.kind === 'maker' ? f.vendor : f.kind === 'risk' ? (RULE_TITLES[f.rule] ?? f.rule) : 'name' in f ? f.name : ''
})
</script>

<template>
  <I18nT :keypath="message" scope="global" :plural="count">
    <template #n><strong class="font-semibold">{{ formatFull(count) }}</strong></template>
    <template #name>
      <RouterLink v-if="link" :to="link" class="font-medium text-[var(--c-accent)] hover:underline"><bdi>{{ name }}</bdi></RouterLink>
      <strong v-else class="font-semibold"><bdi>{{ name }}</bdi></strong>
    </template>
    <template #percent>{{ said.percent }}</template>
    <template #total>{{ said.total }}</template>
    <template #share>{{ said.share }}</template>
    <template #models>{{ said.models }}</template>
    <template #place>{{ said.place }}</template>
    <template #day><DateText v-if="'day' in fact" :value="fact.day" /></template>
    <template #times>{{ said.times }}</template>
    <template #part>{{ said.part }}</template>
  </I18nT>
</template>
