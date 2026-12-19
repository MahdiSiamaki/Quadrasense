<script setup lang="ts">
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '@/design-system/Button.vue'
import type { WidgetViewProps } from '@/features/dashboard/types/widget'
import { handOver } from '@/lib/prefill'
import type { QuickLookupConfig } from './config'

/**
 * A lookup box on the dashboard that opens the Explorer's search with the value already in it.
 *
 * What is typed never leaves this card except to that page, and never through a URL: numbers, SIMs
 * and handsets are handed over in memory (`lib/prefill.ts`), are not stored in the dashboard and are
 * not shared with it. The lookup itself is the page's own audited request. A TAC is a model code, so
 * it opens the device page by its path like everywhere else.
 *
 * The three identifier targets opened three pages until the Explorer's Simple mode replaced them.
 * A saved dashboard keeps its target; it now names the identifier type the search starts with, and
 * the relationships target still lands on the relationships.
 */
const props = defineProps<WidgetViewProps<QuickLookupConfig>>()
const router = useRouter()
const { t } = useI18n()

/** Where each target hands its value, and what it accepts. Its label, placeholder and hint are messages by its key. */
const TARGETS = {
  msisdn: { handTo: 'explorer', kind: 'msisdn', pattern: /^\d{10,12}$/ },
  imsi: { handTo: 'explorer', kind: 'imsi', pattern: /^\d{5,15}$/ },
  relationships: { handTo: 'explorer:relationships', kind: undefined, pattern: /^(\d{10}|\d{14}|\d{15})$/ },
  tac: { handTo: null, kind: undefined, pattern: /^\d{8}$/ },
} as const

const target = computed(() => TARGETS[props.instance.config.target])
const words = computed(() => {
  const key = `dashboard.cards.quickLookup.${props.instance.config.target}`
  return { label: t(`${key}.label`), placeholder: t(`${key}.placeholder`), hint: t(`${key}.hint`) }
})
const value = ref('')
const digits = computed(() => value.value.replace(/[\s-]/g, ''))
const valid = computed(() => target.value.pattern.test(digits.value))
const live = computed(() => props.mode === 'view')
const id = computed(() => `quick-lookup-${props.instance.id}`)

function open() {
  if (!valid.value || !live.value) return
  const { handTo, kind } = target.value
  if (handTo === null) void router.push({ name: 'device-detail', params: { tac: digits.value } })
  else {
    handOver(handTo, digits.value)
    void router.push({ name: 'explorer', query: { kind } })
  }
}
</script>

<template>
  <form class="flex h-full flex-col justify-center gap-1.5" @submit.prevent="open">
    <Field :label="words.label" :control-id="id">
      <div class="flex gap-2">
        <FieldInput
          :id="id"
          v-model="value"
          dir="ltr"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          spellcheck="false"
          :placeholder="words.placeholder"
          :disabled="!live"
          :aria-invalid="value !== '' && !valid"
          class="tabular min-w-0 flex-1 font-mono"
        />
        <Button type="submit" :disabled="!live || !valid">{{ t('dashboard.cards.quickLookup.open') }}</Button>
      </div>
    </Field>
    <p class="text-2xs text-[var(--c-text-muted)]">
      <template v-if="!live">{{ t('dashboard.cards.quickLookup.notLive') }}</template>
      <template v-else-if="value !== '' && !valid">{{ words.hint }}</template>
      <template v-else-if="instance.config.target === 'tac'">{{ t('dashboard.cards.quickLookup.tacNote') }}</template>
      <template v-else>{{ t('dashboard.cards.quickLookup.explorerNote') }}</template>
    </p>
  </form>
</template>
