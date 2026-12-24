<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useModelMoves } from '@/api/catalogue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import { formatFull, formatPercent } from '@/lib/format'

/** Which models this one's users had before, and which they have now (IM-06): the same changes Lifecycle counts, for one model. */
const props = defineProps<{ tac: string }>()
const { t } = useI18n()
const moves = useModelMoves(() => props.tac)
const data = computed(() => moves.data.value)
const sides = computed(() => (data.value ? [{ key: 'from' as const, ...data.value.from }, { key: 'to' as const, ...data.value.to }] : []))
const most = computed(() => Math.max(1, ...sides.value.flatMap((s) => s.rows.map((r) => r.changes))))
</script>

<template>
  <Card v-if="data?.built !== false" :title="t('modelMoves.title')">
    <template #subtitle>
      <I18nT v-if="data" keypath="modelMoves.subtitle" scope="global"><template #from><DateText :value="data.since" /></template><template #model><bdi>{{ data.model }}</bdi></template></I18nT>
    </template>
    <AsyncBoundary :is-loading="moves.isPending.value" :is-error="moves.isError.value" :error="moves.error.value" min-height="12rem" @retry="moves.refetch()">
      <div class="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <section v-for="side in sides" :key="side.key">
          <h3 class="flex items-baseline justify-between gap-3 border-b pb-1.5 text-sm font-medium">
            {{ t(`modelMoves.${side.key}`) }}<span class="tabular text-xs font-normal text-[var(--c-text-secondary)]">{{ t('modelMoves.all', { n: formatFull(side.total) }, side.total) }}</span>
          </h3>
          <p v-if="!side.rows.length" class="py-3 text-sm text-[var(--c-text-muted)]">{{ t('modelMoves.none') }}</p>
          <ol class="flex flex-col">
            <li v-for="r in side.rows" :key="r.name" class="relative flex items-baseline gap-3 py-1.5 text-sm">
              <span aria-hidden="true" class="absolute inset-y-0.5 start-0 rounded-[var(--radius-sm)] bg-[var(--c-accent-subtle)]" :style="{ inlineSize: `${(r.changes / most) * 100}%` }" />
              <RouterLink v-if="r.tac" :to="`/devices/${r.tac}`" class="relative min-w-0 flex-1 ps-2 hover:text-[var(--c-accent)]"><bdi class="truncate-name block! w-fit">{{ r.name }}</bdi></RouterLink>
              <bdi v-else class="truncate-name relative min-w-0 flex-1 ps-2">{{ r.name }}</bdi>
              <span class="tabular relative">{{ formatFull(r.changes) }}</span>
              <span class="tabular relative w-14 text-end text-xs text-[var(--c-text-secondary)]">{{ formatPercent((r.changes / side.total) * 100) }}</span>
            </li>
          </ol>
        </section>
      </div>
      <p class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">{{ t('modelMoves.note') }}</p>
    </AsyncBoundary>
  </Card>
</template>
