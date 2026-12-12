<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import DateText from '@/design-system/DateText.vue'
import type { TimelinePeriod } from '@/api/timeline'

const { t } = useI18n()

/** The stretches of days the feed held something for: "Feb 3, 2026 → Mar 9, 2026; Apr 1, 2026 → now". */
defineProps<{ periods: TimelinePeriod[] }>()
</script>

<template>
  <span v-if="periods.length === 0">{{ t('screens.timeline.neverHeld') }}</span>
  <span v-else>
    <template v-for="(p, i) in periods" :key="i">{{ i > 0 ? '; ' : '' }}<template v-if="p.startsInDump">{{ t('screens.timeline.dump') }}</template><DateText v-else :value="p.start" /> → <DateText v-if="p.end" :value="p.end" /><template v-else>{{ t('screens.timeline.now') }}</template></template>
  </span>
</template>
