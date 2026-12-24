<script setup lang="ts" generic="T">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatFull, isolated } from '@/lib/format'
import type { Pasted } from '@/lib/pasted'
import Field from './Field.vue'
import FieldInput from './FieldInput.vue'

/** A box to paste a list into, saying at once what it was read as. What counts as a value is the caller's (lib/pasted). */
const props = withDefaults(defineProps<{ label: string; hint?: string; pasted: Pasted<T>; most: number; rows?: number; placeholder?: string }>(), { rows: 6 })
const text = defineModel<string>({ required: true })
const { t } = useI18n()
const examples = computed(() => props.pasted.wrong.slice(0, 3).map((w) => isolated(w.slice(0, 24))).join(t('lists.separator')))
</script>

<template>
  <Field v-slot="{ control }" :label="label" :hint="hint">
    <FieldInput v-bind="control" v-model="text" dir="ltr" :rows="rows" spellcheck="false" autocomplete="off" :placeholder="placeholder" class="tabular font-mono" />
    <p v-if="text.trim()" class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-[var(--c-text-secondary)]" role="status">
      <span class="font-medium text-[var(--c-text)]">{{ t('pasted.read', { n: formatFull(pasted.values.length) }, pasted.values.length) }}</span>
      <span v-if="pasted.repeated">{{ t('pasted.repeated', { n: formatFull(pasted.repeated) }) }}</span>
      <span v-if="pasted.over" class="text-[var(--c-warning-text)]">{{ t('pasted.over', { n: formatFull(pasted.over), most: formatFull(most) }) }}</span>
      <span v-if="pasted.wrong.length" class="text-[var(--c-warning-text)]">{{ t('pasted.wrong', { n: formatFull(pasted.wrong.length), examples }) }}</span>
    </p>
  </Field>
</template>
