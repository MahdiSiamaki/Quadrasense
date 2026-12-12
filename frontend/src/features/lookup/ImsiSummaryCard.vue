<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed } from 'vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import type { ImsiSummary } from '@/api/imsi'
import { formatFull, formatDateBoth } from '@/lib/format'
import { INITIAL_DUMP } from '@/lib/initial-dump'
import DerivedIccid from './DerivedIccid.vue'

const { t } = useI18n()

/**
 * What is known about one SIM.
 *
 * Four figures, each of which means something specific about this dataset rather than being a
 * count for its own sake:
 *
 * - more than one **number** on a SIM is a number change, which is rare and worth seeing;
 * - more than one **handset** is a SIM swap, which is the product's core signal;
 * - **active bindings** above one usually means the initial dump listed a month's worth of
 *   handsets rather than an instant's, not that the SIM is in two phones;
 * - **never confirmed** is the honest caveat: roughly half the active population has never been
 *   named by a daily file, so its state rests on the dump alone.
 */
const props = defineProps<{ summary: ImsiSummary; imsi: string }>()

const swapped = computed(() => props.summary.distinctHandsets > 1)
const renumbered = computed(() => props.summary.distinctSubscribers > 1)
</script>

<template>
  <Card>
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.explorer.sim') }}</p>
        <p class="tabular font-mono text-lg font-semibold tracking-tight">
          <IdentifierText :value="imsi" />
        </p>
        <DerivedIccid :imsi="imsi" />
      </div>

      <dl class="tabular flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.widget.options.numbers') }}</dt>
          <dd
            class="text-lg font-semibold"
            :style="renumbered ? { color: 'var(--c-warning-text)' } : undefined"
          >
            {{ formatFull(summary.distinctSubscribers) }}
          </dd>
        </div>

        <div>
          <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.lens.units.handsets') }}</dt>
          <dd
            class="text-lg font-semibold"
            :style="swapped ? { color: 'var(--c-accent)' } : undefined"
          >
            {{ formatFull(summary.distinctHandsets) }}
          </dd>
        </div>

        <div>
          <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.lookup.activeNow') }}</dt>
          <dd class="text-lg font-semibold">{{ formatFull(summary.activeBindings) }}</dd>
        </div>

        <div>
          <dt class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.lookup.seen') }}</dt>
          <dd class="text-sm">
            <template v-if="summary.firstSeen">
              <span
                v-if="summary.firstSeenIsDumpWindow"
                :title="t('screens.lookup.seenAtSomePointBetweenAndThe', { v0: formatDateBoth(INITIAL_DUMP.start), v1: formatDateBoth(INITIAL_DUMP.end) })"
              >
                {{ t('screens.lookup.initialDump') }}
              </span>
              <template v-else><DateText :value="summary.firstSeen" /></template>
              <!-- A SIM still bound has no end: its last change is not when it was last seen. -->
              <template v-if="summary.activeBindings > 0"> {{ t('screens.lookup.stillActive') }}</template>
              <template v-else-if="summary.lastSeen && summary.lastSeen !== summary.firstSeen">
                – <DateText :value="summary.lastSeen" />
              </template>
            </template>
            <span v-else class="text-[var(--c-text-muted)]">{{ t('screens.lookup.noDatedEvent') }}</span>
          </dd>
        </div>
      </dl>
    </div>

    <!--
      One sentence, chosen by what the figures actually say. A card that shows four numbers and
      leaves the reader to interpret them is a card that will be interpreted wrongly.
    -->
    <p class="mt-4 border-t pt-3 text-xs text-[var(--c-text-secondary)]">
      <template v-if="!summary.everTouchedByDailyFile">
        <span class="font-medium text-[var(--c-warning-text)]">{{ t('screens.lookup.neverConfirmed') }}</span>
        {{ t('screens.lookup.noDailyFileHasMentionedThisSIM') }}
      </template>

      <template v-else-if="swapped && renumbered">
        {{ t('screens.lookup.thisSIMHasBeenIn') }} {{ formatFull(summary.distinctHandsets) }} {{ t('screens.lookup.handsetsAndOn') }}
        {{ formatFull(summary.distinctSubscribers) }} {{ t('screens.lookup.numbersBothMovingIsUnusualTheHistory') }}
      </template>

      <template v-else-if="swapped">
        {{ t('screens.lookup.thisSIMHasBeenIn') }} {{ formatFull(summary.distinctHandsets) }} {{ t('screens.lookup.handsetsTheSIMSwapSignalNoteThat') }}
      </template>

      <template v-else-if="renumbered">
        {{ t('screens.lookup.thisSIMHasCarried') }} {{ formatFull(summary.distinctSubscribers) }} {{ t('screens.lookup.numbersIMSIAndMSISDNAre11') }}
      </template>

      <template v-else>
        {{ t('screens.lookup.oneNumberOneHandsetConfirmedByThe') }}
      </template>
    </p>
  </Card>
</template>
