<script setup lang="ts">
import { computed } from 'vue'
import HelpTip from './HelpTip.vue'
import type { ArticleId, PartId } from '@/features/help/articles'
import { useI18n } from 'vue-i18n'
import { compactParts, formatFull, formatPercent, formatPercentPlain } from '@/lib/format'

/**
 * A headline figure that says what it counts.
 *
 * The label alone is ambiguous in this domain: "Subscribers" could reasonably mean
 * phone numbers or SIM cards, and "Devices" could mean handsets or IMEIs including the
 * unknown-device sentinel. Every card therefore carries the identifier it counts, in
 * monospace, directly under the number — so the reading is unambiguous at a glance
 * rather than something you have to remember or look up.
 *
 * A HelpTip carries the definition and exact figure without changing the height of the row.
 */
const props = withDefaults(
  defineProps<{
    label: string
    value: number | null | undefined
    /** The identifier this counts, e.g. "MSISDN". Rendered in monospace. */
    identifier?: string
    /** Extra qualifier shown next to the identifier, e.g. "approx." */
    qualifier?: string
    /** Full definition, shown on request. Say what is included and what is not. */
    definition?: string
    /** The article its help leads to (W10: every ? leads to an article), and the part it opens at. */
    article?: ArticleId
    part?: PartId
    percent?: boolean
    tone?: 'default' | 'muted' | 'warning'
    /** `compact` (the default) shows 125.9M with the exact figure behind it; `full` shows 125,939,523. */
    format?: 'compact' | 'full'
    /**
     * Decimals of a percent value. Unset keeps the original one decimal; set, the value goes through
     * formatPercent, so a share above zero never reads 0.
     */
    precision?: number
  }>(),
  { tone: 'default', percent: false, format: 'compact', precision: undefined },
)

const { t } = useI18n()

/**
 * The unit apart where it is a word, and drawn smaller: at the figure's own size, «۱۱۸٫۹ میلیون» ran 59px past its card on
 * a phone and 43px at 1024. The narrowest cards take a smaller figure too; past that, the word goes to a second line.
 */
const display = computed(() => {
  const whole = (figure: string) => ({ figure, unit: '' })
  if (props.value === null || props.value === undefined) return whole('—')
  if (props.percent) {
    return whole(props.precision === undefined ? formatPercentPlain(props.value, 1) : formatPercent(props.value, props.precision))
  }
  return props.format === 'full' ? whole(formatFull(props.value)) : compactParts(props.value)
})

const exact = computed(() =>
  props.value === null || props.value === undefined || props.percent
    ? undefined
    : formatFull(props.value),
)

const tooltip = computed(() =>
  [props.definition, exact.value ? t('kpi.exact', { value: exact.value }) : null].filter(Boolean).join('\n'),
)

const toneClass = computed(
  () =>
    ({
      default: 'text-[var(--c-text)]',
      muted: 'text-[var(--c-text-secondary)]',
      warning: 'text-[var(--c-warning-text)]',
    })[props.tone],
)
</script>

<template>
  <div
    class="relative rounded-[var(--radius-lg)] border bg-[var(--c-surface)] px-4 py-3.5 shadow-[var(--shadow-xs)]"
  >
    <div class="flex items-start justify-between gap-2">
      <p class="text-xs font-medium tracking-wide text-[var(--c-text-muted)]">
        {{ label }}
      </p>
      <div class="flex shrink-0 items-start gap-0.5">
        <HelpTip v-if="tooltip && article" :label="label" :action-label="t('kpi.about', { label })" :text="tooltip" :article="article" :part="part" />
      <!-- A host's own controls (a dashboard card's menu), at the top of the far end like any card's. -->
      <slot name="actions" />
      </div>
    </div>

    <div class="@container mt-1.5">
      <p class="kpi-value text-2xl leading-none font-semibold rtl:@max-[8rem]:text-xl rtl:@max-[8rem]:leading-none" :class="toneClass">
        {{ display.figure }}<span v-if="display.unit" class="text-sm leading-none font-medium">{{ ` ${display.unit}` }}</span>
      </p>
    </div>

    <p v-if="identifier || qualifier" class="mt-2 flex flex-wrap items-baseline gap-x-1.5">
      <code
        v-if="identifier"
        class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-1.5 py-0.5 font-mono text-2xs text-[var(--c-text-secondary)]"
      >
        {{ identifier }}
      </code>
      <span v-if="qualifier" class="text-2xs text-[var(--c-text-muted)]">
        {{ qualifier }}
      </span>
    </p>
    <slot name="foot" />
  </div>
</template>
