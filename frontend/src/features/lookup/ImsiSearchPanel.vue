<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Card from '@/design-system/Card.vue'
import DateInput from '@/design-system/DateInput.vue'
import DateText from '@/design-system/DateText.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Pagination from '@/design-system/Pagination.vue'
import ImsiSummaryCard from './ImsiSummaryCard.vue'
import ImsiHistoryPanel from './ImsiHistoryPanel.vue'
import DerivedIccid from './DerivedIccid.vue'
import {
  describeTerm,
  prefixBreadth,
  useImsiSearch,
  IMSI_CONSTANT_PREFIX,
  IMSI_LENGTH,
  MIN_IMSI_PREFIX,
  type ImsiMatch,
} from '@/api/imsi'
import { useTopDimension, useDistribution } from '@/api/dashboard'
import { ApiError } from '@/api/client'
import { formatFull } from '@/lib/format'

const { t } = useI18n()

/**
 * Search by IMSI.
 *
 * The page is built around one fact the data forced on it: **every IMSI in this feed begins
 * 43211** - MCC 432, MNC 11 - so the first five digits carry no information. Measured over the
 * 295-million-row current-state table, a five-digit prefix matches every row, eight digits still
 * average 3.4 million, and ten digits average 78,183 with a worst bucket of 557,158.
 *
 * So the input explains the minimum rather than merely enforcing it, and it shows how wide the
 * term is *before* the search runs. A field that says "invalid" teaches nothing; one that says
 * "10 digits leaves 100,000 possible SIMs" teaches the shape of the data.
 *
 * Every search is audited server-side. The IMSI is not recorded - only who searched, how many
 * digits they gave, and how many rows came back. An audit log full of SIM identities would be a
 * second copy of the data it exists to protect.
 *
 * Was the IMSI search page; it is the Explorer's details for a SIM now, and the term comes from
 * the Explorer's search box. A complete IMSI opens its history here, as before. A prefix lists
 * the SIMs it covers, and choosing one asks the Explorer to open that SIM.
 */
const props = defineProps<{ term: string }>()
const emit = defineEmits<{ select: [imsi: string] }>()

const activeOnly = ref(false)
const deviceType = ref('')
const manufacturer = ref('')
const from = ref('')
const to = ref('')
const page = ref(1)

const search = useImsiSearch()
const result = computed(() => search.data.value ?? null)

/** Filter values come from the API, never free text, so a filter cannot name anything unknown. */
const deviceTypes = useDistribution('deviceType', () => ({}), 'bindings')
const vendors = useTopDimension('vendorCanonical', () => ({}), 12, 'bindings')

const term = computed(() => describeTerm(props.term))
const breadth = computed(() => prefixBreadth(term.value.digits.length))

const problem = computed(() => {
  if (term.value.problem) return term.value.problem
  const error = search.error.value
  if (!error) return null
  if (error instanceof ApiError) {
    return error.fieldErrors[0]?.message ?? error.problem?.title ?? t('screens.roles.serverResponded', { v0: error.status })
  }
  return t('dashboard.errors.unreachable')
})

/** The IMSI whose history is open, if any. Only ever a complete one. */
const opened = ref<string | null>(null)

/**
 * Whether a search has been run, separately from whether its result is on screen. The filters
 * keyed off the result, which a failed search clears: the filter that caused the failure then
 * vanished with it, and every retry re-sent it.
 */
const searched = ref(false)

function run(toPage = 1) {
  if (!term.value.ok) return
  searched.value = true
  page.value = toPage
  opened.value = null

  search.mutate({
    imsi: term.value.digits,
    deviceType: deviceType.value || null,
    manufacturer: manufacturer.value || null,
    activeOnly: activeOnly.value,
    from: from.value || null,
    to: to.value || null,
    page: toPage,
    pageSize: 50,
  })
}

watch(() => props.term, () => run(1), { immediate: true })

// Re-running on a filter change rather than making the user press the button again: they have
// already asked for this term, and the filters only narrow it.
watch([activeOnly, deviceType, manufacturer, from, to], () => {
  if (searched.value) run(1)
})

// An exact search with exactly one SIM in it opens itself. The user typed a complete IMSI; making
// them click the single row it returned is a step that carries no decision.
watch(result, (value) => {
  if (value?.isExact && value.items.length > 0) {
    opened.value = value.items[0]?.imsi ?? null
  }
})

function openHistory(match: ImsiMatch) {
  // Only possible on a complete, unmasked IMSI: a masked one cannot be sent back to the server.
  const complete = match.imsi.length === IMSI_LENGTH && /^\d+$/.test(match.imsi)
  if (complete && !result.value?.isExact) {
    emit('select', match.imsi)
    return
  }
  opened.value = complete ? match.imsi : null
}

const masked = computed(() => result.value?.identifiers === 'Masked')
</script>

<template>
  <div class="flex flex-col gap-5">
    <Card>
      <form class="flex flex-col gap-3" @submit.prevent="run(1)">
        <!--
          The one line that teaches the data. It counts digits as they are typed and names what
          the term would match, so the minimum reads as a consequence of the network's numbering
          rather than as an arbitrary rule somebody chose.
        -->
        <p id="imsi-help" class="text-xs" role="status">
          <span v-if="problem" class="text-[var(--c-danger-text)]">{{ problem }}</span>

          <span v-else-if="term.digits.length === 0" class="text-[var(--c-text-muted)]">
            <I18nT keypath="screens.lookup.imsiStart" scope="global">
              <template #prefix><code dir="ltr" class="font-mono"><IdentifierText :value="IMSI_CONSTANT_PREFIX" /></code></template>
              <template #min>{{ formatFull(MIN_IMSI_PREFIX) }}</template>
            </I18nT>
          </span>

          <span v-else-if="term.isExact" class="text-[var(--c-success-text)]">
            {{ t('screens.lookup.fullImsi', { digits: formatFull(term.digits.length) }) }}
          </span>

          <span v-else class="text-[var(--c-text-secondary)]">
            <I18nT keypath="screens.lookup.imsiPrefix" scope="global" :plural="breadth">
              <template #digits>{{ formatFull(term.digits.length) }}</template>
              <template #breadth><span class="tabular font-medium">{{ formatFull(breadth) }}</span></template>
            </I18nT>
          </span>
        </p>

        <!-- Filters appear once a search has been run, and stay if it fails. -->
        <div v-if="searched" class="flex flex-wrap items-end gap-3 border-t pt-3">
          <label class="flex items-center gap-2 text-xs">
            <input v-model="activeOnly" type="checkbox" />
            {{ t('screens.lookup.activeBindingsOnly') }}
          </label>

          <div>
            <label for="f-type" class="block text-2xs text-[var(--c-text-muted)]">
              {{ t('dashboard.lens.filters.deviceType') }}
            </label>
            <select
              id="f-type"
              v-model="deviceType"
              class="mt-0.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
            >
              <option value="">{{ t('dashboard.widget.options.any') }}</option>
              <option v-for="d in deviceTypes.data.value ?? []" :key="d.key" :value="d.key">
                {{ d.key }}
              </option>
            </select>
          </div>

          <div>
            <label for="f-vendor" class="block text-2xs text-[var(--c-text-muted)]">
              {{ t('dashboard.cards.top.headers.manufacturer') }}
            </label>
            <select
              id="f-vendor"
              v-model="manufacturer"
              class="mt-0.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
            >
              <option value="">{{ t('dashboard.widget.options.any') }}</option>
              <option v-for="v in vendors.data.value ?? []" :key="v.key" :value="v.key">
                {{ v.key }}
              </option>
            </select>
          </div>

          <div>
            <label for="f-from" class="block text-2xs text-[var(--c-text-muted)]">
              {{ t('screens.devices.changedFrom') }}
            </label>
            <DateInput
              id="f-from"
              v-model="from"
              class="tabular mt-0.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
            />
          </div>

          <div>
            <label for="f-to" class="block text-2xs text-[var(--c-text-muted)]">
              {{ t('screens.lookup.to') }}
            </label>
            <DateInput
              id="f-to"
              v-model="to"
              class="tabular mt-0.5 rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
            />
          </div>

          <!--
            Stated beside the control, not discovered afterwards. Roughly half the active
            population has never been named by a daily file, so its last-change date is null and a
            date filter silently removes it.
          -->
          <p
            v-if="from || to"
            class="basis-full text-2xs text-[var(--c-warning-text)]"
          >
            {{ t('screens.lookup.aDateFilterExcludesBindingsNoDaily') }}
          </p>
        </div>
      </form>
    </Card>

    <template v-if="result">
      <!-- Masking is a server decision; the page reports it rather than performing it. -->
      <p
        v-if="masked"
        class="rounded-[var(--radius-md)] border px-3 py-2 text-xs"
        :style="{
          borderColor: 'var(--c-warning)',
          backgroundColor: 'var(--c-warning-subtle)',
          color: 'var(--c-warning-text)',
        }"
      >
        <I18nT keypath="screens.lookup.maskedSearch" scope="global">
          <template #permission><code dir="ltr" class="font-mono">identifier.reveal</code></template>
        </I18nT>
      </p>

      <p
        v-if="!result.wellFormed"
        class="rounded-[var(--radius-md)] border px-3 py-2 text-xs"
        :style="{
          borderColor: 'var(--c-warning)',
          backgroundColor: 'var(--c-warning-subtle)',
          color: 'var(--c-warning-text)',
        }"
      >
        {{ t('screens.lookup.unusualImsi', { digits: formatFull(result.term.length), length: formatFull(IMSI_LENGTH) }) }}
      </p>

      <ImsiSummaryCard v-if="result.summary" :summary="result.summary" :imsi="result.term" />

      <Card flush>
        <template #actions>
          <!--
            Rows examined, not only elapsed time. On this dataset an indexed lookup reads a few
            thousand rows and a scan reads 295 million; elapsed time alone moves with cache warmth
            and hides the difference.
          -->
          <span class="tabular text-2xs text-[var(--c-text-muted)]">
            {{ t('screens.lookup.searchCost', { ms: formatFull(result.timing.elapsedMs), rows: formatFull(result.timing.rowsExamined) }, result.timing.rowsExamined) }}
          </span>
        </template>

        <div v-if="result.items.length === 0" class="px-4 py-10 text-center">
          <p class="text-sm text-[var(--c-text-secondary)]">
            <I18nT keypath="screens.lookup.emptySearch" scope="global">
              <template #term><code dir="ltr" class="font-mono"><IdentifierText :value="result.isExact ? result.term : `${result.term}…`" /></code></template>
            </I18nT>
          </p>
          <p class="mt-1 text-xs text-[var(--c-text-muted)]">
            {{ result.leftOut ? t('screens.lookup.thisSIMHoldsNoHandset') : t('screens.lookup.theSIMMayNotBeOnThis') }}
          </p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-start text-sm">
            <thead
              class="border-b text-2xs tracking-wide text-[var(--c-text-muted)] uppercase"
            >
              <tr>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.devices.imsi') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.devices.number') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.explorer.handset') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('pages.device') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.security.state') }}</th>
                <th scope="col" class="px-4 py-2 font-medium">{{ t('screens.devices.lastChange') }}</th>
              </tr>
            </thead>

            <tbody class="divide-y">
              <tr
                v-for="match in result.items"
                :key="`${match.imsi}-${match.msisdn}-${match.imei}`"
                class="hover:bg-[var(--c-surface-hover)]"
                :class="opened === match.imsi ? 'bg-[var(--c-surface-sunken)]' : ''"
              >
                <td class="tabular px-4 py-2 font-mono text-xs">
                  <button
                    v-if="!masked"
                    type="button"
                    class="hover:text-[var(--c-accent)] hover:underline"
                    @click="openHistory(match)"
                  >
                    <IdentifierText :value="match.imsi" />
                  </button>
                  <IdentifierText v-else :value="match.imsi" />
                  <DerivedIccid :imsi="match.imsi" />
                </td>

                <td class="tabular px-4 py-2 font-mono text-xs">
                  <IdentifierText :value="match.msisdn" />
                </td>

                <td class="tabular px-4 py-2 font-mono text-xs">
                  <IdentifierText :value="match.imei" />
                </td>

                <td class="px-4 py-2">
                  <template v-if="match.marketingName || match.manufacturer">
                    <span class="block">{{ match.marketingName ?? match.manufacturer }}</span>
                    <span class="block text-2xs text-[var(--c-text-muted)]">
                      {{ match.manufacturer }}
                      <template v-if="match.deviceType"> · {{ match.deviceType }}</template>
                      <template v-if="match.operatingSystem"> · {{ match.operatingSystem }}</template>
                    </span>
                  </template>
                  <!--
                    Absence stated rather than left blank: a TAC missing from the catalogue is
                    still a handset (ADR-020), and an empty cell reads as a rendering fault. A row
                    with no handset at all never reaches this table.
                  -->
                  <span v-else class="text-xs text-[var(--c-text-muted)]">
                    <I18nT keypath="screens.lookup.missingTac" scope="global">
                      <template #tac><IdentifierText :value="match.tac ?? ''" /></template>
                    </I18nT>
                  </span>
                </td>

                <td class="px-4 py-2">
                  <span
                    class="inline-flex items-center gap-1.5 text-xs"
                    :style="{
                      color: match.isActive ? 'var(--c-text-secondary)' : 'var(--c-text-muted)',
                    }"
                  >
                    <span
                      class="size-1.5 rounded-full"
                      :style="{
                        backgroundColor: match.isActive
                          ? 'var(--c-success)'
                          : 'var(--c-text-muted)',
                      }"
                      aria-hidden="true"
                    />
                    {{ match.isActive ? t('screens.users.active2') : t('screens.explorer.ended2') }}
                  </span>
                </td>

                <td class="tabular px-4 py-2 text-xs text-[var(--c-text-secondary)]">
                  <template v-if="match.lastChangeDate">
                    <DateText :value="match.lastChangeDate" />
                  </template>
                  <span
                    v-else
                    class="text-[var(--c-text-muted)]"
                    :title="t('screens.lookup.noDailyFileHasEverMentionedThis')"
                  >
                    {{ t('screens.devices.dumpOnly') }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <Pagination
          v-if="result.total > result.pageSize"
          :page="result.page"
          :page-size="result.pageSize"
          :total="result.total"
          :loading="search.isPending.value"
          @update:page="(p) => run(p)"
        />
      </Card>

      <ImsiHistoryPanel v-if="opened" :imsi="opened" />
    </template>

    <!-- The empty state carries the explanation, so nobody has to fail first to learn the rule. -->
    <Card v-else-if="!search.isPending.value">
      <div class="py-8 text-center">
        <p class="text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.lookup.enterAnIMSIToSeeTheNumbers') }}
        </p>
        <dl
          class="tabular mx-auto mt-5 grid max-w-md grid-cols-3 gap-4 text-xs"
        >
          <div>
            <dt class="text-[var(--c-text-muted)]">{{ t('screens.lookup.label5Digits') }}</dt>
            <dd class="font-medium">{{ t('screens.lookup.everySIM') }}</dd>
          </div>
          <div>
            <dt class="text-[var(--c-text-muted)]">{{ t('screens.lookup.label10Digits') }}</dt>
            <dd class="font-medium">{{ t('screens.lookup.label78000Rows') }}</dd>
          </div>
          <div>
            <dt class="text-[var(--c-text-muted)]">{{ t('screens.lookup.label15Digits') }}</dt>
            <dd class="font-medium">{{ t('screens.lookup.oneSIM') }}</dd>
          </div>
        </dl>
        <p class="mx-auto mt-3 max-w-md text-2xs text-[var(--c-text-muted)]">
          {{ t('screens.lookup.measuredOver295013916BindingsSearches') }}
        </p>
      </div>
    </Card>
  </div>
</template>
