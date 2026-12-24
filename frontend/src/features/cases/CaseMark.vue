<script setup lang="ts">
import type { CaseOutcome, CaseStatus } from '@/api/cases'
import { useI18n } from 'vue-i18n'
import Icon from '@/design-system/Icon.vue'
import { caseNumber, statusText } from './words'

/** Beside an identifier or a flagged day: it has a case, or this person watches it. Nothing for the others. */
defineProps<{ mark: { caseId: number | null; status: CaseStatus | null; outcome: CaseOutcome | null; watchId?: number | null } | undefined }>()
const { t } = useI18n()
</script>

<template>
  <RouterLink
    v-if="mark?.caseId" :to="`/cases/${mark.caseId}`"
    class="inline-flex min-h-[1.5rem] items-center text-xs text-[var(--c-accent)] hover:underline"
    :title="t('cases.mark.of', { case: caseNumber(mark.caseId), status: statusText(mark.status!, mark.outcome) })"
  ><bdi dir="ltr">{{ caseNumber(mark.caseId) }}</bdi></RouterLink>
  <span v-if="mark?.watchId" class="inline-flex items-center" :title="t('watch.watching')">
    <Icon name="eye" :size="13" class="text-[var(--c-text-secondary)]" /><span class="sr-only">{{ t('watch.watching') }}</span>
  </span>
</template>
