<script setup lang="ts">
import { computed } from 'vue'
import { formatImei, formatMsisdn } from '@/lib/format'

/**
 * A number, a SIM or a handset, always left to right.
 *
 * On a right-to-left page a browser lays out groups of digits from the right: "0912 345 6789" is drawn
 * "6789 345 0912", an IMEI with its serial before its TAC, and a masked one, "43211******6789", with its ends swapped.
 * Persian had it on every page that shows an identifier until 2026-12-02, and whoever read one out read it wrong.
 *
 * Keep the groups on one line. Each wrapped fragment would otherwise be placed
 * separately in the surrounding right-to-left paragraph.
 *
 * The direction is the element's, not marks in the text: an identifier is copied into other systems, and a hidden
 * character would go with it. Inline and isolated, so the words around it and the column it stands in keep the page's
 * own direction. `tests/unit/lib/identifierText.spec.ts` fails on a page that writes one another way.
 */
const props = defineProps<{
  value: string
  /** `msisdn` and `imei` are written in groups. Anything else, and one with no kind, is written as it is. */
  kind?: string | null
}>()

const shown = computed(() => {
  const kind = props.kind?.toLowerCase()
  if (kind === 'msisdn') return formatMsisdn(props.value)
  if (kind === 'imei') return formatImei(props.value)
  return props.value
})
</script>

<template>
  <bdi dir="ltr" class="whitespace-nowrap">{{ shown }}</bdi>
</template>
