<script setup lang="ts">
import Notice from '@/design-system/Notice.vue'
import DataTable from '@/design-system/DataTable.vue'
import { parseDay } from '@/lib/jalali'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Button from '@/design-system/Button.vue'
import Checkbox from '@/design-system/Checkbox.vue'
import HelpTip from '@/design-system/HelpTip.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import { deviceVisit, newVisit, pageSize, throughDay, type Preset } from './deviceVisit'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, inject, toRefs, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useDeviceFacets } from '@/api/devices'
import { modelReadiness, networkAgeText, useModelArrivals, useModelArrivalStatus, useNewModels } from '@/api/modelArrivals'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import PeriodField from '@/design-system/PeriodField.vue'
import Field from '@/design-system/Field.vue'
import { recentDays, type PeriodSelection } from '@/lib/periods'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { formatFull } from '@/lib/format'
import ModelArrivalsChart from './ModelArrivalsChart.vue'

const { t } = useI18n()

/**
 * New models: device models the feed named for the first time.
 *
 * First seen means the first daily file that named one of the model's handsets - not a launch date,
 * and not anything about the handsets themselves. Models the initial dump listed were seen before the
 * data starts and never appear here; the first weeks after 2026-01-26 also fill in models the dump's
 * month happened to miss, so an early first-seen date says less than a late one.
 */
const status = useModelArrivalStatus()
const ready = computed(() => status.data.value?.ready === true)
const facets = useDeviceFacets()

const visit = inject(deviceVisit)!
visit.models = newVisit().models
const { grain, preset, from, to, brand, deviceType, knownOnly, fewSims, page } = toRefs(visit.models)
const validDay = (v: string) => parseDay(v) === v
const { address } = useFilterAddress({
  grain: param(grain, ['week', 'month']),
  preset: param(preset, ['7', '30', '90', 'custom']),
  from: param(from, validDay), to: param(to, validDay),
  brand: param(brand, v => v.length <= 100),
  deviceType: param(deviceType),
  knownOnly: param(knownOnly),
  fewSims: param(fewSims),
}, {
  page,
  restore() {
    // An old link may hold one end of a period, from before a new one needed both (W6): it reads as running from that
    // day to the latest, or from the first recorded day to that one (the owner, 2026-12-19). Only a reversed pair goes.
    if (from.value && to.value && from.value > to.value) from.value = to.value = ''
    if (from.value || to.value) preset.value = 'custom'
    else if (preset.value === 'custom') preset.value = '30'
  },
})
watch(address, value => { visit.modelAddress = value }, { immediate: true, flush: 'sync' })
const { draft, apply } = useFilterText(brand, true)
const chips = computed(() => [
  brand.value && { text: brand.value, remove: () => { brand.value = '' } },
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
  knownOnly.value && { text: t('dashboard.widget.labels.knownToGsmaOnly'), remove: () => { knownOnly.value = false } },
  fewSims.value && { text: t('fewSims.show'), remove: () => { fewSims.value = false } },
])
const arrivals = useModelArrivals(grain, ready)

const through = computed(() => status.data.value?.dataThrough ?? null)
const range = computed(() => {
  if (!through.value) return { from: undefined, to: undefined }
  if (preset.value === 'custom') return { from: from.value || undefined, to: to.value || undefined }
  return throughDay(through.value, Number(preset.value))
})

const periods = computed(() => [7, 30, 90].map(days =>
  recentDays(days, t('dateField.ofData', { n: formatFull(days) }), through.value ?? undefined)))
const selected = computed<PeriodSelection>({
  get: () => ({
    preset: preset.value === 'custom' ? '' : preset.value,
    from: range.value.from ?? '', to: range.value.to ?? '',
  }),
  set: value => {
    preset.value = (value.preset || 'custom') as Preset
    from.value = value.preset ? '' : value.from
    to.value = value.preset ? '' : value.to
  },
})

const query = computed(() => ({
  ...range.value,
  brand: brand.value.trim() || undefined,
  deviceType: deviceType.value || undefined,
  knownOnly: knownOnly.value,
  fewSims: fewSims.value,
  page: page.value,
  pageSize,
}))

const list = useNewModels(query, ready)

const result = computed(() => list.data.value ?? null)
</script>

<template>
  <div class="flex flex-col gap-5">
    <AsyncBoundary
      :is-loading="status.isPending.value"
      :is-error="status.isError.value"
      :error="status.error.value"
      min-height="10rem"
      @retry="status.refetch()"
    >
      <Notice v-if="status.data.value && !status.data.value.ready">
        {{ modelReadiness(status.data.value) }}
      </Notice>

      <template v-else>
        <Card :title="t('dashboard.cards.modelArrivals.headers.models')">
          <template #subtitle>
  <I18nT keypath="screens.devices.firstDaily" scope="global">
    <template #day><DateText :value="status.data.value?.dataStart" /></template>
  </I18nT>
</template>
          <template #actions>
            <SegmentedControl
              v-model="grain"
              :options="[
                { value: 'month', label: t('dateField.month') },
                { value: 'week', label: t('dashboard.widget.options.week') },
              ]"
              :label="t('dashboard.widget.labels.period')"
            />
          </template>
          <ModelArrivalsChart v-if="arrivals.data.value" :data="arrivals.data.value" />
          <AsyncBoundary
            v-else
            :is-loading="arrivals.isPending.value"
            :is-error="arrivals.isError.value"
            :error="arrivals.error.value"
            min-height="15rem"
            @retry="arrivals.refetch()"
          />
          <p class="mt-2 text-2xs text-[var(--c-text-muted)]">
            <I18nT keypath="screens.devices.earlyModels" scope="global">
              <template #day><DateText :value="status.data.value?.dataStart" /></template>
            </I18nT>
          </p>
        </Card>

        <FilterBar :chips="chips">
          <Field v-slot="{ control }" :label="t('dashboard.cards.newModels.headers.firstSeen')">
            <PeriodField v-bind="control" v-model="selected" :presets="periods" :max="through ?? undefined" :disabled="!through" />
          </Field>
          <Field v-slot="{ control }" :label="t('risk.columns.brand')">
            <Search v-bind="control" v-model="draft" maxlength="100" :placeholder="t('dashboard.widget.options.any')" @keydown.enter="apply" @blur="apply" @clear="apply" />
          </Field>
          <Field v-slot="{ control }" :label="t('dashboard.lens.filters.deviceType')">
            <Select v-bind="control" v-model="deviceType">
              <option value="">{{ t('screens.devices.allDeviceTypes') }}</option>
              <option v-for="item in facets.data.value?.deviceTypes ?? []" :key="item.value" :value="item.value">{{ item.value }}</option>
            </Select>
          </Field>
          <template #check>
            <span class="flex flex-wrap items-center gap-x-4">
              <Checkbox v-model="knownOnly" :label="t('dashboard.widget.labels.knownToGsmaOnly')" />
              <span class="inline-flex items-center gap-1">
                <Checkbox v-model="fewSims" :label="t('fewSims.show')" />
                <HelpTip article="devices" :label="t('fewSims.mark')" :text="t('fewSims.help')" />
              </span>
            </span>
          </template>
        </FilterBar>
        <FilterResults :count="result?.total" :pending="list.isPlaceholderData.value" :failed="list.isError.value" :revision="list.dataUpdatedAt.value" />
        <Card flush :class="{ 'opacity-60': list.isPlaceholderData.value }">
          <AsyncBoundary
            v-if="!result"
            :is-loading="list.isPending.value"
            :is-error="list.isError.value"
            :error="list.error.value"
            min-height="15rem"
            class="p-4"
            @retry="list.refetch()"
          />
          <template v-else>
            <p v-if="result.fewSimsLeftOut" class="flex flex-wrap items-center gap-x-2 border-b px-4 py-1.5 text-xs text-[var(--c-text-secondary)]">
              {{ t('fewSims.leftOut', { n: formatFull(result.fewSimsLeftOut) }, result.fewSimsLeftOut) }}
              <Button variant="link" size="sm" @click="fewSims = true">{{ t('fewSims.showThem') }}</Button>
            </p>
            <div class="overflow-x-auto">
              <DataTable
                :busy="list.isFetching.value"
                :label="t('pages.newModels')"
                :rows="result.rows"
                :row-key="m => m.tac"
                compact
                two-lines
              >
                <template #headers>
                  <th scope="col" class="font-medium">{{ t('risk.columns.model') }}</th>
                  <th scope="col" class="font-medium">{{ t('dashboard.lens.filters.deviceType') }}</th>
                  <th scope="col" class="font-medium">{{ t('risk.columns.tac') }}</th>
                  <th scope="col" class="font-medium">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</th>
                  <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.newModels.headers.networkAge') }}</th>
                  <th scope="col" class="text-end font-medium">{{ t('screens.devices.daysSeen') }}</th>
                  <th scope="col" class="text-end font-medium">{{ t('screens.devices.handsetsIMEIsOnDayOne') }}</th>
                  <th scope="col" class="text-end font-medium">{{ t('dashboard.cards.newModels.headers.handsets') }}</th>
                  <th scope="col" class="text-end font-medium">{{ t('screens.devices.simsNowEst') }}</th>
                </template>
                <template #cells="{ row: m }">
                  <td>
                    <RouterLink :to="`/devices/${m.tac}`" class="font-medium text-[var(--c-accent)] hover:underline">
                      <bdi>{{ m.model ?? t('dashboard.cards.newModels.notInGsma') }}</bdi>
                    </RouterLink>
                    <span v-if="m.brand" class="text-[var(--c-text-secondary)]"> · <bdi>{{ m.brand }}</bdi></span>
                  </td>
                  <td class="text-[var(--c-text-secondary)]">{{ m.deviceType ?? '—' }}</td>
                  <td class="tabular whitespace-nowrap font-mono">{{ m.tac }}</td>
                  <td class="tabular whitespace-nowrap"><DateText :value="m.firstSeen" /></td>
                  <td class="tabular text-end whitespace-nowrap">{{ networkAgeText(m.networkAgeDays, false) }}</td>
                  <td class="tabular text-end">{{ formatFull(m.daysSeen) }}</td>
                  <td class="tabular text-end">{{ formatFull(m.firstDayImeis) }}</td>
                  <td class="tabular text-end">{{ m.handsets === null ? '—' : formatFull(m.handsets) }}</td>
                  <td class="tabular text-end">{{ m.sims === null ? '—' : formatFull(m.sims) }}</td>
                </template>
                <template #summary v-if="result.rows.length === 0">
                  <td colspan="9" class="text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.newModels.none') }}</td>
                </template>
              </DataTable>
            </div>
          </template>
          <Pagination
            v-if="result"
            :page="result.page"
            :page-size="result.pageSize"
            :total="result.total"
            :loading="list.isFetching.value"
            @update:page="(p: number) => (page = p)"
          />
          <p v-if="result" class="border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">
            <I18nT keypath="screens.devices.modelArrivals" scope="global" :plural="result.total">
              <template #n>{{ formatFull(result.total) }}</template>
              <template #from><DateText :value="result.from" /></template>
              <template #to><DateText :value="result.to" /></template>
            </I18nT>
          </p>
        </Card>
      </template>
    </AsyncBoundary>
  </div>
</template>
