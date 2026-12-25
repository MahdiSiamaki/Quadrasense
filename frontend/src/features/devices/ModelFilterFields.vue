<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ABILITIES, useModelTags, useSegments, type ModelFilter } from '@/api/catalogue'
import Field from '@/design-system/Field.vue'
import Select from '@/design-system/Select.vue'
import { formatGregorianYear } from '@/lib/format'
import { ABILITY_NAME, slotsText, statedText } from './modelFilter'

/** The catalogue's further filters (IM-04): what a model can do, how old it is, our own tag, and a saved segment. */
const filter = defineModel<ModelFilter>({ required: true })
const segment = defineModel<string>('segment', { required: true })
const { t } = useI18n()
const tags = useModelTags()
const segments = useSegments()
const set = (key: keyof ModelFilter, value: string) => { filter.value = { ...filter.value, [key]: value } }
const any = computed(() => ({ value: '', label: t('dashboard.widget.options.any') }))
const TAGS = computed(() => [any.value, ...(tags.data.value ?? []).map((x) => ({ value: String(x.id), label: x.name }))])
const SEGMENTS = computed(() => [any.value, ...(segments.data.value ?? []).map((x) => ({ value: String(x.id), label: x.name }))])
const STATED = computed(() => [any.value, ...(['yes', 'no', 'unknown'] as const).map((value) => ({ value, label: statedText(value) }))])
const SLOTS = computed(() => [any.value, ...['1', '2', 'more'].map((value) => ({ value, label: slotsText(value) }))])
const YEARS = computed(() => [any.value, ...Array.from({ length: new Date().getFullYear() - 1999 }, (_, i) => String(new Date().getFullYear() - i)).map((value) => ({ value, label: formatGregorianYear(value) }))])
</script>

<template>
  <Field v-for="key in ABILITIES" :key="key" v-slot="{ control }" :label="ABILITY_NAME[key]()">
    <Select v-bind="control" :model-value="filter[key] ?? ''" :options="STATED" @update:model-value="set(key, $event as string)" />
  </Field>
  <Field v-slot="{ control }" :label="t('screens.devices.simSlots')">
    <Select v-bind="control" :model-value="filter.simSlots ?? ''" :options="SLOTS" @update:model-value="set('simSlots', $event as string)" />
  </Field>
  <Field v-for="key in (['allocatedFrom', 'allocatedTo'] as const)" :key="key" v-slot="{ control }" :label="t(`modelFilter.${key}`)">
    <Select v-bind="control" :model-value="filter[key] ?? ''" :options="YEARS" @update:model-value="set(key, $event as string)" />
  </Field>
  <Field v-slot="{ control }" :label="t('modelFilter.tag')">
    <Select v-bind="control" :model-value="filter.tag ?? ''" :options="TAGS" @update:model-value="set('tag', $event as string)" />
  </Field>
  <Field v-slot="{ control }" :label="t('modelFilter.segment')">
    <Select v-bind="control" v-model="segment" :options="SEGMENTS" />
  </Field>
</template>
