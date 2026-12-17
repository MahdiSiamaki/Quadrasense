<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { formatFull, formatPercent, formatTimeLeft } from '@/lib/format'
import { useUploadQueue } from './uploadQueue'

/**
 * Uploads still going, shown from any page.
 *
 * The upload queue outlives the Import Center (uploadQueue.ts), so somewhere else has to say it
 * is still running - otherwise the next thing the operator learns about the file is the browser
 * asking whether to leave the page. Not on the Import Center itself, which shows every file.
 */
const route = useRoute()
const { t } = useI18n()
const { totals } = useUploadQueue()

const shown = computed(() => totals.value !== null && route.name !== 'imports')
const left = computed(() => (totals.value ? formatTimeLeft(totals.value.msLeft) : null))
</script>

<template>
  <RouterLink
    v-if="shown && totals"
    to="/imports"
    class="tabular inline-flex h-[1.75rem] shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs whitespace-nowrap text-[var(--c-text-secondary)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
    :aria-description="t('shell.uploadingTitle', { n: formatFull(totals.files) }, totals.files)"
    aria-live="polite"
  >
    <span class="size-1.5 motion-safe:animate-pulse rounded-full bg-[var(--c-accent)]" aria-hidden="true" />
    {{ t('shell.uploading', { n: formatFull(totals.files), percent: formatPercent(Math.floor(totals.percent), 0) }, totals.files) }}<template v-if="left"> · {{ left }}</template>
  </RouterLink>
</template>
