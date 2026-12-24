<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CampaignResult } from '@/api/campaigns'
import StatusBadge from '@/design-system/StatusBadge.vue'

/** What a comparison of the two groups allows to be said. A difference that chance could have made is never drawn as one. */
defineProps<{ result: CampaignResult }>()
const { t } = useI18n()
const TONE = { more: 'success', less: 'warning', none: 'neutral', few: 'neutral' } as const
</script>

<template><StatusBadge compact :tone="TONE[result.verdict]" :dot="result.verdict !== 'few'">{{ t(`campaigns.verdict.${result.verdict}`) }}</StatusBadge></template>
