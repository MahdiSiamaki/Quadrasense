<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import Card from '@/design-system/Card.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateField from '@/design-system/DateField.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import DateText from '@/design-system/DateText.vue'
import DeviceImage from './DeviceImage.vue'
import DeviceTimelineChart from './DeviceTimelineChart.vue'
import DeviceIdentifiersPanel from './DeviceIdentifiersPanel.vue'
import DeviceImageUpload from './DeviceImageUpload.vue'
import { useDevice, useDeviceTimeline } from '@/api/devices'
import { networkAgeText, useModelNetworkAge } from '@/api/modelArrivals'
import { useAuth, Permission } from '@/features/auth/useAuth'
import { allocationDay, formatFull, formatSignedDecimal } from '@/lib/format'

const { t } = useI18n()

/**
 * One device model.
 *
 * The page is laid out to answer, in this order: **what is it**, **how many are there**, **what
 * can it do**, **what happened to it**, and only then **which identifiers are on it**. That last
 * one is the sensitive one and it is last on the page as well as behind its own permission —
 * a reader who came here to identify a handset has to scroll past the population figures to get
 * there, which is the right amount of friction for bulk exposure of personal identifiers.
 */

const route = useRoute()
const tac = computed(() => String(route.params['tac'] ?? ''))

const { can } = useAuth()

const device = useDevice(tac)
const detail = computed(() => device.data.value ?? null)
const age = useModelNetworkAge(tac)

/** The timeline's own range, defaulting to everything the change log covers. */
const from = ref('')
const to = ref('')
const range = computed(() => ({ from: from.value || null, to: to.value || null }))
const timeline = useDeviceTimeline(tac, range)

const title = computed(() => {
  const d = detail.value
  if (!d) return t('pages.device')
  return d.marketingName || d.model || d.brand || t('screens.devices.tac', { v0: d.tac })
})

/** The GSMA fields worth a row each, with the blanks dropped rather than rendered as dashes. */
const specification = computed(() => {
  const d = detail.value
  if (!d) return []

  return [
    { get label() { return t('dashboard.cards.top.headers.manufacturer') }, value: d.manufacturer },
    { get label() { return t('screens.devices.vendorCurated') }, value: d.vendor !== d.manufacturer ? d.vendor : null },
    { get label() { return t('risk.columns.brand') }, value: d.brand },
    { get label() { return t('risk.columns.model') }, value: d.model },
    { get label() { return t('screens.devices.marketingName') }, value: d.marketingName },
    { get label() { return t('dashboard.lens.filters.deviceType') }, value: d.deviceType },
    { get label() { return t('dashboard.form.filters.operatingSystem') }, value: d.operatingSystem },
    { get label() { return t('screens.devices.oem') }, value: d.oem },
    { get label() { return t('screens.devices.organisationID') }, value: d.organisationId },
    { get label() { return t('screens.devices.allocated') }, value: d.allocationDate, date: allocationDay(d.allocationDate) },
    { get label() { return t('screens.devices.gsmaRecordUpdated') }, value: d.lastUpdatedDate },
    { get label() { return t('screens.devices.simSlots') }, value: d.simSlots },
    { get label() { return t('screens.devices.imeisPerDevice') }, value: d.imeiQuantity },
    { get label() { return t('screens.devices.bluetooth') }, value: d.bluetooth },
    { get label() { return t('screens.devices.nfc') }, value: d.nfc },
    { get label() { return t('screens.devices.wlan') }, value: d.wlan },
  ].filter((row) => row.value !== null && row.value !== '')
})

/**
 * Capability, as three states.
 *
 * Null is rendered as "not stated" and not as "no", because the GSMA record leaving a field blank
 * is not the same as it saying the device lacks the feature — and for IMS emergency calling that
 * blank covers 94% of TACs. A page whose job is to report what the source says must not quietly
 * decide on its behalf.
 */
const capabilities = computed(() => {
  const c = detail.value?.capabilities
  if (!c) return []
  return [
    { get label() { return t('dashboard.widget.options.lte') }, state: c.lte },
    { label: '5G', state: c.fiveG },
    { get label() { return t('dashboard.widget.options.esim') }, state: c.esim },
    { get label() { return t('screens.devices.imsEmergency') }, state: c.imsEmergency },
  ]
})

const bandsOpen = ref(false)
</script>

<template>
  <div class="flex flex-col gap-5">
    <nav class="text-xs text-[var(--c-text-muted)]">
      <RouterLink to="/devices" class="hover:text-[var(--c-text)]">{{ t('nav.devices') }}</RouterLink>
      <span aria-hidden="true"> / </span>
      <span class="tabular">{{ tac }}</span>
    </nav>

    <AsyncBoundary
      :is-loading="device.isPending.value"
      :is-error="device.isError.value"
      :error="device.error.value"
      min-height="24rem"
      @retry="device.refetch()"
    >
      <template v-if="detail">
        <div class="flex flex-col gap-5">
          <!-- Identity. Picture, name, and the three things that name the model. -->
          <Card>
            <div class="flex flex-wrap items-start gap-5">
              <div class="size-28 shrink-0">
                <DeviceImage
                  :tac="detail.tac"
                  :has-image="detail.hasImage"
                  :name="detail.vendor ?? detail.brand"
                  :device-type="detail.deviceType"
                  size="lg"
                />
              </div>

              <div class="min-w-0 flex-1">
                <h1 class="text-xl font-semibold tracking-tight">{{ title }}</h1>
                <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
                  {{ detail.vendor ?? detail.manufacturer ?? t('screens.devices.unknownManufacturer') }}
                  <template v-if="detail.deviceType"> · {{ detail.deviceType }}</template>
                  <template v-if="detail.operatingSystem"> · {{ detail.operatingSystem }}</template>
                </p>

                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    class="tabular rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-2 py-0.5 text-xs"
                  >
                    {{ t('risk.columns.tac') }} {{ detail.tac }}
                  </span>
                  <span
                    class="rounded-[var(--radius-sm)] bg-[var(--c-surface-sunken)] px-2 py-0.5 text-2xs text-[var(--c-text-muted)]"
                  >
                    <I18nT keypath="screens.devices.snapshotVersion" scope="global">
                      <template #version><IdentifierText :value="String(detail.tacVersionId)" /></template>
                    </I18nT>
                  </span>
                </div>

                <!--
                  The honest explanation for a page full of blanks. A TAC can be on the network
                  and absent from the GSMA snapshot — measured at 0.20% of bindings — and without
                  this the reader concludes the system is broken rather than that the source is
                  silent.
                -->
                <p
                  v-if="!detail.knownToGsma"
                  class="mt-2 rounded-[var(--radius-md)] border border-[var(--c-warning)] px-2.5 py-1.5 text-xs"
                >
                  <I18nT keypath="screens.devices.unknownDetails" scope="global">
                    <template #missing><strong>{{ t('screens.devices.notInTheActiveGSMASnapshot') }}</strong></template>
                  </I18nT>
                </p>
              </div>

              <DeviceImageUpload
                v-if="can(Permission.DeviceImageManage)"
                :tac="detail.tac"
                :has-image="detail.hasImage"
                :source-note="detail.imageSourceNote"
                :updated-at="detail.imageUpdatedAt"
                @changed="device.refetch()"
              />
            </div>
          </Card>

          <!-- Population. -->
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p class="text-2xs text-[var(--c-text-muted)]">{{ t('charts.activeBindings') }}</p>
              <p class="tabular mt-1 text-xl font-semibold">
                {{ formatFull(detail.population.bindings) }}
              </p>
              <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                {{ t('screens.devices.numberSIMHandset') }}
              </p>
            </Card>
            <Card>
              <p class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.lens.units.handsets') }}</p>
              <p class="tabular mt-1 text-xl font-semibold">
                {{ formatFull(detail.population.handsets) }}
              </p>
              <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                {{ t('screens.devices.distinctIMEIsEstimated') }}
              </p>
            </Card>
            <Card>
              <p class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.cards.risk.deviceTypes.unit.sims') }}</p>
              <p class="tabular mt-1 text-xl font-semibold">
                {{ formatFull(detail.population.sims) }}
              </p>
              <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                {{ t('screens.devices.distinctIMSIsEstimated') }}
              </p>
            </Card>
            <Card>
              <p class="text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.widget.options.numbers') }}</p>
              <p class="tabular mt-1 text-xl font-semibold">
                {{ formatFull(detail.population.subscribers) }}
              </p>
              <p class="mt-0.5 text-2xs text-[var(--c-text-muted)]">
                {{ t('screens.devices.distinctMSISDNsEstimated') }}
              </p>
            </Card>
          </div>

          <div class="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div class="flex flex-col gap-5">
              <!-- Movement. -->
              <Card :title="t('screens.devices.dailyMovement')" :subtitle="t('screens.devices.addAndRemoveEventsNotDevices')">
                <template #actions>
                  <div class="flex flex-wrap items-end gap-2">
                    <DateField
                      v-model="from"
                      :label="t('screens.users.from')"
                      :min="timeline.data.value?.earliestAvailable ?? undefined"
                      :max="timeline.data.value?.latestAvailable ?? undefined"
                      class="tabular rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
                    />
                    <DateField
                      v-model="to"
                      :label="t('screens.devices.to')"
                      :min="timeline.data.value?.earliestAvailable ?? undefined"
                      :max="timeline.data.value?.latestAvailable ?? undefined"
                      class="tabular rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1 text-xs"
                    />
                    <button
                      v-if="from || to"
                      type="button"
                      class="rounded-[var(--radius-md)] px-1.5 py-1 text-2xs text-[var(--c-text-muted)] hover:bg-[var(--c-surface-hover)]"
                      @click="from = ''; to = ''"
                    >
                      {{ t('screens.devices.clear') }}
                    </button>
                  </div>
                </template>

                <AsyncBoundary
                  :is-loading="timeline.isPending.value"
                  :is-error="timeline.isError.value"
                  :error="timeline.error.value"
                  min-height="12rem"
                  @retry="timeline.refetch()"
                >
                  <DeviceTimelineChart
                    v-if="timeline.data.value"
                    :points="timeline.data.value.points"
                  />
                </AsyncBoundary>

                <p class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
                  <I18nT keypath="screens.devices.movementEvents" scope="global">
                    <template #events><em>{{ t('dashboard.cards.vendorMovement.events') }}</em></template>
                  </I18nT>
                  <span v-if="timeline.data.value">
                    {{ t('screens.devices.queryTiming', { ms: formatFull(timeline.data.value.timing.elapsedMs) }) }}
                  </span>
                </p>
              </Card>

              <DeviceIdentifiersPanel
                v-if="can(Permission.DeviceIdentifiers)"
                :tac="detail.tac"
              />

              <Card v-else :title="t('dashboard.widget.options.identifiers')">
                <p class="text-sm text-[var(--c-text-secondary)]">
                  <I18nT keypath="screens.devices.bulkPermission" scope="global" :plural="detail.population.handsets">
                    <template #n>{{ formatFull(detail.population.handsets) }}</template>
                    <template #permission><code dir="ltr" class="text-xs">device.identifiers</code></template>
                  </I18nT>
                </p>
              </Card>
            </div>

            <div class="flex flex-col gap-5">
              <!-- Growth, relative to the network. -->
              <Card :title="t('screens.devices.populationChange')" :subtitle="t('screens.devices.againstTheFirstDelivery')">
                <dl class="flex flex-col gap-2 text-sm">
                  <div class="flex items-baseline justify-between gap-3">
                    <dt class="text-[var(--c-text-secondary)]">{{ t('screens.devices.atFirstDelivery') }}</dt>
                    <dd class="tabular font-medium">
                      {{ formatFull(detail.population.bindingsAtStart) }}
                    </dd>
                  </div>
                  <div class="flex items-baseline justify-between gap-3">
                    <dt class="text-[var(--c-text-secondary)]">{{ t('screens.devices.now') }}</dt>
                    <dd class="tabular font-medium">
                      {{ formatFull(detail.population.bindings) }}
                    </dd>
                  </div>
                  <div class="flex items-baseline justify-between gap-3 border-t pt-2">
                    <dt class="text-[var(--c-text-secondary)]">{{ t('dashboard.cards.vendorMovement.column.change') }}</dt>
                    <!-- No bindings at the start: there is no percentage of zero to show or compare. -->
                    <dd
                      v-if="detail.population.changePercent === null"
                      class="text-end text-xs text-[var(--c-text-muted)]"
                    >
                      {{ t('screens.devices.newSinceTheFirstDelivery') }}
                    </dd>
                    <dd
                      v-else
                      class="tabular font-medium"
                      :style="{
                        color:
                          Math.round(detail.population.changePercent * 100) >= 0
                            ? 'var(--c-success-text)'
                            : 'var(--c-danger-text)',
                      }"
                    >
                      {{ formatSignedDecimal(detail.population.changePercent, 2) }}%
                    </dd>
                  </div>
                  <div
                    v-if="detail.population.vsNetworkPoints !== null"
                    class="flex items-baseline justify-between gap-3"
                  >
                    <dt class="text-[var(--c-text-secondary)]">{{ t('screens.devices.againstTheNetwork') }}</dt>
                    <dd
                      class="tabular font-medium"
                      :style="{
                        color:
                          Math.round(detail.population.vsNetworkPoints * 10) >= 0
                            ? 'var(--c-success-text)'
                            : 'var(--c-danger-text)',
                      }"
                    >
                      {{ t('screens.devices.sharePoints', { points: formatSignedDecimal(detail.population.vsNetworkPoints, 1) }) }}
                    </dd>
                  </div>
                </dl>

                <p
                  v-if="detail.population.vsNetworkPoints !== null"
                  class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]"
                >
                  <I18nT keypath="screens.devices.populationExplanation" scope="global">
                    <template #share><em>{{ t('screens.devices.share') }}</em></template>
                  </I18nT>
                </p>
                <p v-else class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.devices.thisModelHadNoBindingsAtThe') }}
                </p>
              </Card>

              <!-- Capability. -->
              <Card :title="t('screens.devices.capability')" :subtitle="t('screens.devices.asTheGSMARecordStatesIt')">
                <ul class="flex flex-col gap-1.5 text-sm">
                  <li
                    v-for="c in capabilities"
                    :key="c.label"
                    class="flex items-center justify-between gap-3"
                  >
                    <span class="text-[var(--c-text-secondary)]">{{ c.label }}</span>
                    <span
                      class="rounded-[var(--radius-sm)] px-1.5 py-0.5 text-2xs font-medium"
                      :class="
                        c.state === true
                          ? 'bg-[var(--c-success-subtle)] text-[var(--c-success-text)]'
                          : c.state === false
                            ? 'bg-[var(--c-surface-sunken)] text-[var(--c-text-secondary)]'
                            : 'bg-[var(--c-surface-sunken)] text-[var(--c-text-muted)]'
                      "
                    >
                      {{ c.state === true ? t('screens.devices.yes') : c.state === false ? t('screens.devices.no') : t('screens.devices.notStated') }}
                    </span>
                  </li>
                </ul>
                <p class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.devices.notStatedIsTheGSMARecordSaying') }}
                </p>
              </Card>

              <!-- Everything else the record says. -->
              <Card :title="t('screens.devices.gsmaRecord')">
                <dl class="flex flex-col gap-1.5 text-sm">
                  <div
                    v-for="row in specification"
                    :key="row.label"
                    class="flex items-baseline justify-between gap-3"
                  >
                    <dt class="shrink-0 text-xs text-[var(--c-text-secondary)]">
                      {{ row.label }}
                    </dt>
                    <dd class="min-w-0 text-end" :title="row.date ? undefined : row.value ?? undefined">
                      <DateText v-if="row.date" :value="row.date" />
                      <bdi v-else class="truncate-name">{{ row.value }}</bdi>
                    </dd>
                  </div>
                </dl>

                <div v-if="detail.bands" class="mt-3 border-t pt-2">
                  <button
                    type="button"
                    class="text-xs text-[var(--c-accent)] hover:underline"
                    @click="bandsOpen = !bandsOpen"
                  >
                    {{ t(bandsOpen ? 'screens.devices.hideBands' : 'screens.devices.showBands') }}
                  </button>
                  <!-- Behind a disclosure because this field runs to several hundred characters. -->
                  <p
                    v-if="bandsOpen"
                    class="mt-2 max-h-48 overflow-y-auto break-words text-2xs leading-relaxed text-[var(--c-text-secondary)]"
                  >
                    {{ detail.bands }}
                  </p>
                </div>
              </Card>

              <!-- Where to go next. -->
              <Card :title="t('screens.devices.related')">
                <ul class="flex flex-col gap-1.5 text-sm">
                  <li v-if="can(Permission.LookupImsi)">
                    <I18nT keypath="screens.devices.relatedLink" scope="global">
                      <template #link><RouterLink to="/explorer?kind=imsi" class="text-[var(--c-accent)] hover:underline">{{ t('screens.devices.searchByIMSI') }}</RouterLink></template>
                      <template #description><span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.oneSIMSHandsetsAndHistory') }}</span></template>
                    </I18nT>
                  </li>
                  <li v-if="can(Permission.LookupSubscriber)">
                    <I18nT keypath="screens.devices.relatedLink" scope="global">
                      <template #link><RouterLink to="/explorer?kind=msisdn" class="text-[var(--c-accent)] hover:underline">{{ t('screens.devices.subscriberLookup') }}</RouterLink></template>
                      <template #description><span class="text-2xs text-[var(--c-text-muted)]">{{ t('screens.devices.oneNumberSSIMsAndHandsets') }}</span></template>
                    </I18nT>
                  </li>
                  <li v-if="can(Permission.ImportView)">
                    <RouterLink to="/imports" class="text-[var(--c-accent)] hover:underline">
                      {{ t('pages.importCenter') }}
                    </RouterLink>
                    <span class="text-2xs text-[var(--c-text-muted)]">
                      — <I18nT keypath="screens.devices.snapshotSource" scope="global"><template #version><IdentifierText :value="String(detail.tacVersionId)" /></template></I18nT>
                    </span>
                  </li>
                </ul>

                <!-- First seen is the first daily file that named any of its handsets (analytics
                     migration 025): not the earliest last change among its current bindings, which
                     makes a model whose early bindings were replaced look newer than it is. -->
                <p v-if="age.data.value" class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
                  <template v-if="age.data.value.inDump">
                    {{ t('screens.devices.dumpAge', { age: networkAgeText(age.data.value.networkAgeDays, true) }) }}
                  </template>
                  <template v-else>
                    <I18nT keypath="screens.devices.fileAge" scope="global">
                      <template #day><DateText :value="age.data.value.firstSeen" /></template>
                      <template #age>{{ networkAgeText(age.data.value.networkAgeDays, false) }}</template>
                    </I18nT>
                  </template>
                  {{ t('screens.devices.networkAgeIsTimeInThisData') }}
                  <template v-if="detail.population.lastSeen">
  <I18nT keypath="screens.devices.lastMention" scope="global">
    <template #day><DateText :value="detail.population.lastSeen" /></template>
  </I18nT>
</template>
                </p>
                <p
                  v-else-if="detail.population.firstSeen || detail.population.lastSeen"
                  class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]"
                >
                  <I18nT keypath="screens.devices.lastDailyMention" scope="global">
                    <template #day><DateText :value="detail.population.lastSeen" /></template>
                  </I18nT>
                </p>
                <p v-else class="mt-3 border-t pt-2 text-2xs text-[var(--c-text-muted)]">
                  {{ t('screens.devices.noDailyFileHasEverNamedA') }}
                </p>
              </Card>
            </div>
          </div>
        </div>
      </template>
    </AsyncBoundary>
  </div>
</template>
