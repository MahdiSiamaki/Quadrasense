<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SegmentedControl, { type SegmentOption } from '@/design-system/SegmentedControl.vue'
import { optionsOf, useAppearance } from '@/lib/appearance'

/**
 * The language, one step from any page (docs/architecture/22-internationalization.md).
 *
 * The same setting the Appearance page offers, so it follows the person's account. Each language by its own
 * name, so a person who cannot read the other one can still find theirs. On the rail it is one button
 * that names the other language: the joined buttons do not fit 72 px.
 */
defineProps<{ compact?: boolean }>()

const { appearance, set } = useAppearance()
const { t } = useI18n()

const languages = computed<SegmentOption<string>[]>(() =>
  optionsOf('language').map((value) => ({ value, label: t(`language.${value}`) })),
)

const other = computed(() => (appearance.language === 'fa' ? 'en' : 'fa'))
const switchTo = computed(() => t('shell.switchLanguage', { language: t(`language.${other.value}`) }))
</script>

<template>
  <button
    v-if="compact"
    type="button"
    class="grid size-9 place-items-center rounded-full text-xs font-semibold text-[var(--c-text-secondary)] transition-colors hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
    :lang="other"
    :aria-label="switchTo"
    :title="switchTo"
    @click="set('language', other)"
  >
    {{ t(`language.short.${other}`) }}
  </button>
  <SegmentedControl
    v-else
    :model-value="appearance.language"
    :options="languages"
    :label="t('appearance.language.label')"
    @update:model-value="set('language', $event)"
  />
</template>
