<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { listed, widgetWords } from '../registry/words'
import type { WidgetDefinition } from '../types/widget'

/**
 * What a widget shows, how it counts and what it needs - the Add Widget dialog's details for the
 * selected entry. Drawn in the side panel on a wide screen and in a disclosure below the catalogue on a
 * narrow one, so a phone sees the same unit, time scope and caveats before adding.
 */
defineProps<{
  definition: WidgetDefinition<any>
  filters: string
  needs: string[]
  missing: string[]
}>()

const { t } = useI18n()
</script>

<template>
  <div>
    <dl class="space-y-2 text-xs">
      <div><dt class="font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.about.counts') }}</dt><dd>{{ widgetWords.unit(definition.unit) }}</dd></div>
      <div><dt class="font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.about.time') }}</dt><dd>{{ widgetWords.timeScope(definition.timeScope) }}</dd></div>
      <div><dt class="font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.about.filters') }}</dt><dd>{{ filters }}</dd></div>
      <div><dt class="font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.about.source') }}</dt><dd class="font-mono text-2xs [overflow-wrap:anywhere]"><bdi>{{ definition.source }}</bdi></dd></div>
      <div>
        <dt class="font-medium text-[var(--c-text-secondary)]">{{ t('dashboard.catalogue.about.needs') }}</dt>
        <dd>{{ listed(needs) || t('dashboard.catalogue.about.nothing') }}</dd>
      </div>
    </dl>
    <ul v-if="definition.caveats.length" class="mt-3 list-disc space-y-1 ps-4 text-2xs text-[var(--c-text-muted)]">
      <li v-for="c in definition.caveats" :key="c">{{ widgetWords.caveat(c) }}</li>
    </ul>
    <p v-if="missing.length" class="mt-3 text-xs text-[var(--c-warning-text)]" role="note">
      {{ t('dashboard.catalogue.about.cannot', { permissions: listed(missing) }) }}
    </p>
  </div>
</template>
