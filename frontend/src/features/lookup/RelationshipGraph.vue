<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, watch } from 'vue'
import Card from '@/design-system/Card.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import { useRelationshipExplorer } from '@/api/relationships'
import { ApiError } from '@/api/client'
import { formatFull } from '@/lib/format'
import DerivedIccid from './DerivedIccid.vue'

const { t } = useI18n()

/**
 * Explore what one identifier is connected to, and step from any of them to the next.
 *
 * The three identifiers are the grain of this whole dataset - a binding is
 * `(msisdn, imsi, imei)` - so every relationship shown here is a fact already in the data rather
 * than something computed. What the page does is reach it from whichever one the operator happens
 * to hold, and let them keep going.
 *
 * The one exception is the paired-handset section, which is derived and says so.
 *
 * Was the Relationship explorer page; it is the Explorer's Relationships view now. The identifier
 * comes from the Explorer's search box, and a click on a neighbour asks the Explorer to open it,
 * so the details and the history follow it too.
 */
const props = defineProps<{ identifier: string }>()
const emit = defineEmits<{ explore: [identifier: string] }>()

const explorer = useRelationshipExplorer()
const graph = computed(() => explorer.data.value ?? null)

/** Without identifier.reveal the neighbours arrive redacted, and a redacted value cannot be explored. */
const masked = computed(() => graph.value?.identifiers === 'Masked')

watch(() => props.identifier, (identifier) => explorer.mutate(identifier), { immediate: true })

function explore(value: string) {
  emit('explore', value)
}

const centreKindLabel = computed(() => {
  const g = graph.value
  return g?.kind === 'Msisdn' ? t('screens.explorer.phoneNumber') : g?.kind === 'Imei' ? t('screens.explorer.handset') : t('screens.explorer.sim')
})

const errorMessage = computed(() => {
  const e = explorer.error.value
  if (!e) return null
  if (e instanceof ApiError) return e.problem?.detail ?? e.message
  return e instanceof Error ? e.message : String(e)
})

const sections = computed(() => {
  const g = graph.value
  if (!g) return []
  return [
    { key: 'subscribers', get title() { return t('screens.lookup.phoneNumbers') }, get unit() { return t('screens.explorer.msisdn') }, nodes: g.subscribers },
    { key: 'sims', get title() { return t('dashboard.cards.risk.deviceTypes.unit.sims') }, get unit() { return t('screens.devices.imsi') }, nodes: g.sims },
    { key: 'handsets', get title() { return t('dashboard.lens.units.handsets') }, get unit() { return t('dashboard.cards.risk.list.kind.imei') }, nodes: g.handsets },
  ].filter((s) => s.nodes.length > 0 || g.withheld.includes(s.key))
})

function isWithheld(key: string): boolean {
  return graph.value?.withheld.includes(key) ?? false
}
</script>

<template>
  <div class="space-y-5">
    <p v-if="explorer.isPending.value && !graph" class="text-sm text-[var(--c-text-muted)]" role="status">
      {{ t('screens.lookup.followingTheLinks') }}
    </p>

    <div
      v-if="errorMessage"
      class="rounded-[var(--radius-md)] border border-[var(--c-danger)] bg-[var(--c-danger-subtle)] p-4"
      role="alert"
    >
      <p class="text-sm font-semibold">{{ errorMessage }}</p>
    </div>

    <template v-if="graph">
      <Card>
        <div class="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p class="text-xs text-[var(--c-text-muted)]">{{ centreKindLabel }}</p>
            <p class="tabular mt-1 font-mono text-lg font-semibold">
              <IdentifierText :value="graph.centre" :kind="graph.kind" />
            </p>
          </div>
          <p class="text-2xs text-[var(--c-text-muted)]">
            {{ formatFull(graph.elapsedMs) }} {{ t('screens.devices.ms2') }} {{ formatFull(graph.rowsExamined) }} {{ t('screens.explorer.rowsRead') }}
          </p>
        </div>

        <p v-if="!graph.found" class="mt-3 text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.lookup.wellFormedButItAppearsNowhereIn') }}
        </p>

        <p
          v-if="graph.truncated"
          class="mt-3 rounded-[var(--radius-md)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs"
        >
          {{ t('screens.lookup.thisIdentifierHasMoreBindingsThanThe') }}
        </p>

        <!-- Masking is a server decision; the page reports it rather than performing it. -->
        <p
          v-if="masked"
          class="mt-3 rounded-[var(--radius-md)] bg-[var(--c-warning-subtle)] px-3 py-2 text-xs"
        >
          {{ t('screens.lookup.identifiersAreShownMaskedYourAccountDoes') }}
          <code dir="ltr" class="font-mono">identifier.reveal</code>{{ t('screens.lookup.soTheServerRedactedThemBeforeSending2') }}
        </p>
      </Card>

      <!-- At most two sections can show (the centre is not its own neighbour): two columns, not three. -->
      <div v-if="sections.length" class="grid gap-5" :class="sections.length > 1 ? 'lg:grid-cols-2' : ''">
        <Card v-for="section in sections" :key="section.key" :title="section.title" flush>
          <template #actions>
            <span class="text-2xs text-[var(--c-text-muted)]">
              {{ formatFull(section.nodes.length) }} · {{ section.unit }}
            </span>
          </template>

          <p
            v-if="isWithheld(section.key)"
            class="px-4 py-3 text-xs text-[var(--c-warning-text)]"
          >
            {{ t('screens.lookup.withheldYouDoNotHavePermissionTo') }} {{ section.title.toLowerCase() }}{{ t('screens.lookup.thisIsNotAnEmptyResult') }}
          </p>

          <ul v-else class="max-h-[28rem] divide-y overflow-y-auto">
            <!-- Indexed: two different identifiers can mask to the same string. -->
            <li v-for="(node, i) in section.nodes" :key="`${i}:${node.value}`">
              <button
                type="button"
                class="w-full px-4 py-2.5 text-start enabled:hover:bg-[var(--c-surface-hover)] disabled:cursor-default"
                :disabled="masked"
                @click="explore(node.value)"
              >
                <span class="tabular block font-mono text-sm">
                  <IdentifierText :value="node.value" :kind="node.kind" />
                </span>
                <DerivedIccid v-if="node.kind === 'Imsi'" :imsi="node.value" />

                <span class="mt-0.5 block text-2xs text-[var(--c-text-muted)]">
                  <template v-if="node.marketingName">
                    {{ node.brand }} {{ node.marketingName }} ·
                  </template>
                  <span :class="node.activeBindings > 0 ? 'text-[var(--c-success-text)]' : ''">
                    {{ node.activeBindings > 0 ? t('charts.tooltip.active') : t('screens.explorer.ended') }}
                  </span>
                  ·
                  <template v-if="node.lastConfirmed">
                    {{ t('screens.lookup.lastConfirmed') }} <DateText :value="node.lastConfirmed" />
                  </template>
                  <template v-else>{{ t('screens.lookup.neverInADailyFile') }}</template>
                </span>
              </button>
            </li>
          </ul>
        </Card>
      </div>

      <!--
        The one derived section on the page, and the only one that can be incomplete.
      -->
      <Card
        :title="t('screens.lookup.samePhysicalHandset')"
        :subtitle="t('screens.lookup.twoIMEIsShownToBeTheTwo')"
      >
        <ul v-if="graph.paired.length" class="divide-y">
          <li v-for="(pair, i) in graph.paired" :key="`${i}:${pair.imei}`" class="py-2.5 first:pt-0">
            <button
              type="button"
              class="w-full text-start disabled:cursor-default"
              :disabled="masked"
              @click="explore(pair.imei)"
            >
              <span class="tabular block font-mono text-sm">
                <IdentifierText :value="pair.imei" kind="imei" />
              </span>
              <span class="mt-0.5 block text-2xs text-[var(--c-text-muted)]">
                <template v-if="pair.marketingName">{{ pair.marketingName }} · </template>
                {{ t('screens.lookup.sameModelAtAPairedIMEIPosition') }}
                <strong>{{ formatFull(pair.sharedSubscribers) }}</strong>
                {{ t('screens.lookup.phoneNumber', pair.sharedSubscribers) }} {{ t('screens.lookup.seenOnBoth') }}
              </span>
            </button>
          </li>
        </ul>

        <p v-else class="text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.lookup.noPairCouldBeShownForThis') }}
        </p>

        <template #footer>
          <!--
            The caveat the product owner asked for, with its reason.

            It matters because absence here is not evidence of absence in the world: most dual-SIM
            handsets on this network will never appear as a pair, and a reader who does not know
            why would take "no pair" to mean "single-SIM phone".
          -->
          <div class="space-y-2 text-2xs text-[var(--c-text-muted)]">
            <p>
              <strong>{{ t('screens.lookup.thisWillNotShowEveryRealPair') }}</strong> {{ t('screens.lookup.theFeedRecordsABindingNumberSIM') }} <em>{{ t('screens.devices.and') }}</em> {{ t('screens.lookup.theSamePhoneNumberHasBeenSeen') }}
            </p>
            <p>
              {{ t('screens.lookup.manufacturersDoNotAllocateAlikeAndThere') }}
              <strong>{{ t('screens.lookup.adjacentSerialInOneTAC') }}</strong> {{ t('screens.lookup.xiaomiAndRedmiMeasuredOnOneRedmi') }} <strong>{{ t('screens.lookup.zero') }}</strong> {{ t('screens.lookup.atDistances23And1000') }} <strong>{{ t('screens.lookup.identicalSerialInATwinTAC') }}</strong> {{ t('screens.lookup.samsungWhereTheGSMADatabaseListsBoth') }}
            </p>
            <p>
              {{ t('screens.lookup.theLimitThatRemainsIsTheFeed') }} <em>{{ t('screens.lookup.this') }}</em> {{ t('screens.lookup.networkHasUsedItSoAPhone') }}
              <em>{{ t('screens.lookup.not') }}</em> {{ t('screens.lookup.shownToBeSingleSIMCoverageWill') }}
            </p>
          </div>
        </template>
      </Card>
    </template>
  </div>
</template>
