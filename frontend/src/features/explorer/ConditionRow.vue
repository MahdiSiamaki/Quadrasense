<script setup lang="ts">
import FieldInput from '@/design-system/FieldInput.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import Select from '@/design-system/Select.vue'
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, useId } from 'vue'
import type { ExplorerField, ExplorerOperator } from '@/api/explorer'
import DateInput from '@/design-system/DateInput.vue'
import { arity, blankValues, isList, operatorLabel, type ConditionDraft } from './model'
import { DIGIT_TYPES, iconButton, mono } from './ui'

const { t } = useI18n()

/**
 * One condition: NOT, a field, an operator, and the values that operator takes.
 *
 * Edits the node in place. The node belongs to the page's reactive draft, and a tree editor that
 * re-emitted every keystroke up through six levels of groups would be all plumbing.
 *
 * The inputs follow the field: a date picker for a date, a list for Label fields, digits in
 * monospace for identifiers. What an identifier may look like is the server's decision - it
 * normalises "0912 345 6789" to the stored number and says precisely what is wrong otherwise,
 * and the message comes back to this row.
 */
const props = defineProps<{
  node: ConditionDraft
  /** Fields a condition here may use: the dataset's, or the query's measures in Having. */
  fields: ExplorerField[]
  problems?: string[]
  /** Whether the user holds a field's permission; a field they lack is shown but not offered. */
  allowed: (field: ExplorerField) => boolean
}>()

defineEmits<{ remove: [] }>()

const id = useId()
const field = computed(() => props.fields.find((f) => f.name === props.node.field))
const operators = computed(() => field.value?.operators ?? [])
const bounds = computed(() => arity(props.node.operator))

function setField(name: string) {
  const next = props.fields.find((f) => f.name === name)
  props.node.field = name
  if (!next) return
  if (!next.operators.includes(props.node.operator)) {
    props.node.operator = next.operators.includes('Equals') ? 'Equals' : (next.operators[0] ?? 'Equals')
  }
  props.node.values = blankValues(props.node.operator, next.type)
}

function setOperator(op: ExplorerOperator) {
  const wasList = isList(props.node.operator)
  props.node.operator = op
  if (isList(op) !== wasList) {
    props.node.values = isList(op) ? [props.node.values.filter((v) => v).join(', ')] : blankValues(op, field.value?.type)
    return
  }
  const { max } = arity(op)
  const kept = props.node.values.slice(0, max)
  while (kept.length < arity(op).min) kept.push('')
  props.node.values = kept
}

const digits = computed(() => DIGIT_TYPES.has(field.value?.type ?? ''))

/** What a value is called aloud; of two, which of them it is. */
const valueName = (i: number) => (bounds.value.min > 1 ? `${serviceText(field.value?.label)}, ${i === 0 ? t('phrases.from') : t('screens.lookup.to')}` : t('screens.explorer.value', { v0: serviceText(field.value?.label) }))
</script>

<template>
  <div
    class="flex flex-col gap-1 rounded-[var(--radius-md)] py-1"
    :class="problems?.length ? 'bg-[var(--c-danger-subtle)] px-2' : ''"
  >
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="inline-flex items-center gap-1">
        <Checkbox v-model="node.not" :label="t('screens.explorer.not')" />
        <HelpTip :label="t('screens.explorer.not')" :text="t('screens.explorer.negatesThisCondition')" />
      </span>

      <Select
        :id="`${id}-field`"
        :model-value="node.field"
        :aria-label="t('screens.explorer.field')"
        @change="setField(($event.target as HTMLSelectElement).value)"
        outer-class="min-w-36"
      >
        <option value="" disabled>{{ t('screens.explorer.chooseAField') }}</option>
        <option v-for="f in fields" :key="f.name" :value="f.name" :disabled="!allowed(f)">
          {{ allowed(f) ? serviceText(f.label) : t('screens.explorer.fieldPermission', { field: serviceText(f.label), permission: f.permission }) }}
        </option>
      </Select>

      <Select
        v-if="field"
        :model-value="node.operator"
        :aria-label="t('screens.explorer.comparison')"
        @change="setOperator(($event.target as HTMLSelectElement).value as ExplorerOperator)"
      >
        <option v-for="op in operators" :key="op" :value="op">{{ operatorLabel(op, field.type) }}</option>
      </Select>

      <template v-if="field && bounds.max > 0">
        <!-- A list: typed or pasted, one per line or comma-separated. -->
        <FieldInput
          v-if="isList(node.operator)"
          v-model="node.values[0]"
          :rows="1"
          :dir="digits ? 'ltr' : undefined"
          :aria-label="t('screens.explorer.valuesSeparatedByCommasOrNewLines')"
          :placeholder="t('screens.explorer.valuesSeparatedByCommasOrNewLines')"
          :class="digits ? mono : undefined"
          class="max-w-40"
        />

        <template v-else>
          <template v-for="(_, i) in bounds.min" :key="i">
            <span v-if="i > 0" class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.and') }}</span>

            <Select
              v-if="field.type === 'Boolean'"
              v-model="node.values[i]"
              :aria-label="t('screens.explorer.value', { v0: serviceText(field.label) })"
            >
              <option value="true">{{ field.name === 'active' ? t('charts.tooltip.active') : t('screens.explorer.yes') }}</option>
              <option value="false">{{ field.name === 'active' ? t('screens.explorer.ended') : t('screens.explorer.no') }}</option>
            </Select>

            <Select
              v-else-if="field.type === 'Label' && field.values"
              v-model="node.values[i]"
              :aria-label="t('screens.explorer.value', { v0: serviceText(field.label) })"
            >
              <option value="" disabled>{{ t('screens.explorer.choose') }}</option>
              <option v-for="v in field.values" :key="v" :value="v">{{ v }}</option>
            </Select>

            <DateInput
              v-else-if="field.type === 'Date'"
              :model-value="node.values[i] ?? ''"
              class="w-40"
              :label="valueName(i)"
              @update:model-value="node.values[i] = $event"
            />

            <FieldInput
              v-else
              v-model="node.values[i]"
              :dir="digits ? 'ltr' : undefined"
              :type="field.type === 'Number' ? 'number' : 'text'"
              :inputmode="digits || field.type === 'Number' ? 'numeric' : undefined"
              :min="field.type === 'Number' ? 0 : undefined"
              autocomplete="off"
              spellcheck="false"
              :aria-label="valueName(i)"
              :class="digits ? mono : undefined"
              class="max-w-40"
            />
          </template>
        </template>
      </template>

      <button type="button" :class="iconButton" class="ms-auto" :aria-label="t('screens.explorer.removeCondition')" @click="$emit('remove')">
        <span aria-hidden="true" class="text-lg leading-none">&times;</span>
      </button>
    </div>

    <p v-if="field?.description" class="text-2xs text-pretty text-[var(--c-text-muted)]">
      {{ serviceText(field.description) }}
    </p>
    <p v-for="(message, i) in problems" :key="i" class="text-2xs text-[var(--c-danger-text)]" role="alert">
      {{ message }}
    </p>
  </div>
</template>
