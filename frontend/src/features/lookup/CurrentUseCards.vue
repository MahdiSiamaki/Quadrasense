<script setup lang="ts">
import { computed } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import type { CurrentUse } from '@/api/currentUse'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { formatFull } from '@/lib/format'

/**
 * The two questions support and fraud ask first about a number, answered before the list of bindings:
 * which handset is it on now, and has its SIM or its handset changed.
 *
 * Every answer says how sure it is, and that is the point: one number in five has several handsets the
 * feed never removed, and naming one of them without a word about it would be a guess read as a fact.
 */
const props = defineProps<{ current: CurrentUse; of: 'number' | 'sim' }>()
const { t } = useI18n()

const handset = computed(() => props.current.handset)
const swap = computed(() => props.current.swap)
const TONES = { certain: 'success', likely: 'accent', unclear: 'warning', none: 'neutral' } as const
/** A number asks when another SIM came; a SIM, when it came to its number. */
const simDay = computed(() => (props.of === 'sim' ? swap.value.simSince : swap.value.simChanged))
/** Without a handset to name, neither can its arrival be: the card says so in place of "no change seen". */
const named = computed(() => handset.value.certainty === 'certain' || handset.value.certainty === 'likely')
const reason = computed(() => t(`currentUse.why.${handset.value.certainty}`, { n: formatFull(handset.value.active) }, handset.value.active))
</script>

<template>
  <div class="grid items-stretch gap-5 lg:grid-cols-2">
    <Card :title="t('currentUse.handset')">
      <template #help><HelpTip article="explorer" :label="t('currentUse.handset')" :text="t('currentUse.handsetHelp')" /></template>
      <template #actions>
        <StatusBadge :tone="TONES[handset.certainty]">{{ t(`currentUse.certainty.${handset.certainty}`) }}</StatusBadge>
      </template>
      <template v-if="named">
        <p class="text-lg font-semibold"><bdi>{{ handset.marketingName ?? t('screens.lookup.unknownDevice') }}</bdi></p>
        <p class="text-xs text-[var(--c-text-secondary)]">
          <bdi>{{ [handset.brand, handset.deviceType].filter(Boolean).join(' · ') }}</bdi>
        </p>
        <dl class="mt-3 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
          <dt class="text-[var(--c-text-secondary)]">{{ t('currentUse.imeis', handset.imeis.length) }}</dt>
          <dd class="tabular font-mono">
            <span v-for="imei in handset.imeis" :key="imei" class="block"><IdentifierText :value="imei" kind="imei" /></span>
          </dd>
          <dt class="text-[var(--c-text-secondary)]">{{ t('currentUse.since') }}</dt>
          <dd><DateText v-if="handset.since" :value="handset.since" /><template v-else>{{ t('currentUse.beforeData') }}</template></dd>
        </dl>
      </template>
      <p class="text-pretty text-xs text-[var(--c-text-secondary)]" :class="{ 'mt-3 border-t pt-3': named }">{{ reason }}</p>
    </Card>

    <Card :title="t('currentUse.swap')">
      <template #help><HelpTip article="explorer" :label="t('currentUse.swap')" :text="t('currentUse.swapHelp')" /></template>
      <template #actions>
        <StatusBadge :tone="swap.recent ? 'warning' : 'neutral'">{{
          t(swap.recent ? 'currentUse.recent' : 'currentUse.notRecent', { n: formatFull(swap.recentDays) }, swap.recentDays)
        }}</StatusBadge>
      </template>
      <dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
        <dt class="text-[var(--c-text-secondary)]">{{ t(of === 'sim' ? 'currentUse.simCame' : 'currentUse.simChanged') }}</dt>
        <dd class="font-medium">
          <DateText v-if="simDay" :value="simDay" />
          <span v-else class="font-normal">
            <I18nT v-if="swap.simSince" keypath="currentUse.firstSeen" scope="global"><template #day><DateText :value="swap.simSince" /></template></I18nT>
            <template v-else>{{ t(of === 'sim' ? 'currentUse.beforeData' : 'currentUse.noChange') }}</template>
          </span>
        </dd>

        <dt class="text-[var(--c-text-secondary)]">{{ t('currentUse.handsetChanged') }}</dt>
        <dd class="font-medium">
          <template v-if="swap.handsetChanged">
            <DateText :value="swap.handsetChanged" />
            <span v-if="swap.previousHandset" class="block text-xs font-normal text-[var(--c-text-secondary)]">
              <I18nT keypath="currentUse.from" scope="global"><template #handset><bdi>{{ swap.previousHandset }}</bdi></template></I18nT>
            </span>
          </template>
          <span v-else class="font-normal">{{ t(named ? 'currentUse.noChange' : 'currentUse.ownerChange.unknown') }}</span>
        </dd>

        <dt class="text-[var(--c-text-secondary)]">{{ t('currentUse.together') }}</dt>
        <dd><DateText v-if="swap.togetherSince" :value="swap.togetherSince" /><template v-else>{{ t(named ? 'currentUse.beforeData' : 'currentUse.ownerChange.unknown') }}</template></dd>

        <template v-if="of === 'number'">
          <dt class="text-[var(--c-text-secondary)]">{{ t('currentUse.owner') }}</dt>
          <dd :class="{ 'font-medium text-[var(--c-warning-text)]': swap.ownerChange === 'possible' }">
            {{ t(`currentUse.ownerChange.${swap.ownerChange}`, { n: formatFull(swap.daysWithoutSim ?? 0) }, swap.daysWithoutSim ?? 1) }}
          </dd>
        </template>
      </dl>
      <p class="mt-3 border-t pt-3 text-xs text-[var(--c-text-secondary)]">
        <I18nT keypath="currentUse.asOf" scope="global"><template #day><DateText :value="current.asOf" /></template></I18nT>
      </p>
    </Card>
  </div>
</template>
