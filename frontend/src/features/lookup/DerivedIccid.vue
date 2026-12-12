<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed } from 'vue'
import { iccidNote, iccidFromImsi } from '@/api/iccid'
import IdentifierText from '@/design-system/IdentifierText.vue'

const { t } = useI18n()

/**
 * A SIM's ICCID, under its IMSI. Derived, and titled so: the feed carries no ICCID.
 *
 * Shows nothing for an IMSI that has none - a masked one, or one that is not 15 digits.
 */
const props = defineProps<{ imsi: string | null | undefined }>()

const iccid = computed(() => iccidFromImsi(props.imsi))
</script>

<template>
  <span
    v-if="iccid"
    class="tabular block font-mono text-2xs font-normal text-[var(--c-text-muted)]"
    :title="iccidNote()"
  >
    {{ t('screens.explorer.iccid') }} <IdentifierText :value="iccid" />
  </span>
</template>
