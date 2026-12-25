<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import Icon from '@/design-system/Icon.vue'
import { formatCompact, formatPercent } from '@/lib/format'

/** A figure's goal, by when, and how far off it is (IM-02). */
const props = defineProps<{ goal: number; value: number | null | undefined; side?: 'atLeast' | 'atMost' | undefined; day?: string | null | undefined; percent?: boolean | undefined }>()
const { t } = useI18n()
const side = computed(() => props.side ?? 'atLeast')
/** A share is shown as finely as its goal was set, and the distance to it one digit finer. */
const digits = computed(() => Math.min(3, String(props.goal).split('.')[1]?.length ?? 0))
const shown = (n: number, finer = 0) => (props.percent ? formatPercent(n, digits.value + finer) : formatCompact(n))
const away = computed(() => (props.value === null || props.value === undefined ? null : side.value === 'atMost' ? props.value - props.goal : props.goal - props.value))
</script>

<template>
  <p class="flex items-start gap-1.5 text-xs text-pretty text-[var(--c-text-secondary)]">
    <Icon v-if="away !== null && away <= 0" name="check" class="mt-0.5 text-[var(--c-success-text)]" />
    <Icon v-else name="flag" class="mt-0.5 text-[var(--c-text-muted)]" />
    <span>
      <I18nT :keypath="`goal.${side}${day ? 'By' : ''}`" scope="global">
        <template #n><span class="font-medium text-[var(--c-text)]">{{ shown(goal) }}</span></template>
        <template #day><DateText :value="day ?? null" /></template>
      </I18nT>
      <template v-if="away !== null"> · {{ away <= 0 ? t(`goal.met.${side}`) : t(`goal.away.${side}`, { n: shown(away, 1) }) }}</template>
    </span>
  </p>
</template>
