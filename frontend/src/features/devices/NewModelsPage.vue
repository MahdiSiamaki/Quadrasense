<script setup lang="ts">
import { parseDay } from '@/lib/jalali'
import { param, useFilterAddress, useFilterText } from '@/lib/useFilterAddress'
import Search from '@/design-system/Search.vue'
import Select from '@/design-system/Select.vue'
import Checkbox from '@/design-system/Checkbox.vue'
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
const { grain, preset, from, to, brand, deviceType, knownOnly, page } = toRefs(visit.models)
const validDay = (v: string) => parseDay(v) === v
const { address } = useFilterAddress({
  grain: param(grain, ['week', 'month']),
  preset: param(preset, ['7', '30', '90', 'custom']),
  from: param(from, validDay), to: param(to, validDay),
  brand: param(brand, v => v.length <= 100),
  deviceType: param(deviceType),
  knownOnly: param(knownOnly),
}, {
  page,
  restore() {
    if (from.value && to.value && from.value <= to.value) preset.value = 'custom'
    else {
      from.value = to.value = ''
      if (preset.value === 'custom') preset.value = '30'
    }
  },
})
watch(address, value => { visit.modelAddress = value }, { immediate: true, flush: 'sync' })
const { draft, apply } = useFilterText(brand, true)
const chips = computed(() => [
  brand.value && { text: brand.value, remove: () => { brand.value = '' } },
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
  knownOnly.value && { text: t('dashboard.widget.labels.knownToGsmaOnly'), remove: () => { knownOnly.value = false } },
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
      <p
        v-if="status.data.value && !status.data.value.ready"
        class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-sm text-[var(--c-text-secondary)]"
        role="status"
      >
        {{ modelReadiness(status.data.value) }}
      </p>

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
          <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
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
            <Checkbox v-model="knownOnly" :label="t('dashboard.widget.labels.knownToGsmaOnly')" />
          </template>
        </FilterBar>
        <FilterResults :count="result?.total" :pending="list.isPlaceholderData.value" :failed="list.isError.value" :revision="list.dataUpdatedAt.value" />
        <Card flush :class="{ 'opacity-60': list.isPlaceholderData.value }">
          <div class="overflow-x-auto">
            <table class="w-full text-xs" :aria-busy="list.isFetching.value">
              <thead class="bg-[var(--c-surface-sunken)] text-start text-2xs text-[var(--c-text-muted)]">
                <tr>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('risk.columns.model') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.lens.filters.deviceType') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('risk.columns.tac') }}</th>
                  <th scope="col" class="px-3 py-2 font-medium">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.cards.newModels.headers.networkAge') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.devices.daysSeen') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.devices.handsetsIMEIsOnDayOne') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('dashboard.cards.newModels.headers.handsets') }}</th>
                  <th scope="col" class="px-3 py-2 text-end font-medium">{{ t('screens.devices.simsNowEst') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="result && result.rows.length === 0">
                  <td colspan="9" class="px-3 py-8 text-center text-[var(--c-text-muted)]">{{ t('dashboard.cards.newModels.none') }}</td>
                </tr>
                <tr v-for="m in result?.rows ?? []" :key="m.tac" class="border-t">
                  <td class="px-3 py-2">
                    <RouterLink :to="`/devices/${m.tac}`" class="font-medium text-[var(--c-accent)] hover:underline">
                      {{ m.model ?? t('dashboard.cards.newModels.notInGsma') }}
                    </RouterLink>
                    <span v-if="m.brand" class="text-[var(--c-text-secondary)]"> · {{ m.brand }}</span>
                  </td>
                  <td class="px-3 py-2 text-[var(--c-text-secondary)]">{{ m.deviceType ?? '—' }}</td>
                  <td class="tabular px-3 py-2 font-mono">{{ m.tac }}</td>
                  <td class="tabular px-3 py-2 whitespace-nowrap"><DateText :value="m.firstSeen" /></td>
                  <td class="tabular px-3 py-2 text-end whitespace-nowrap">{{ networkAgeText(m.networkAgeDays, false) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(m.daysSeen) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(m.firstDayImeis) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ m.handsets === null ? '—' : formatFull(m.handsets) }}</td>
                  <td class="tabular px-3 py-2 text-end">{{ m.sims === null ? '—' : formatFull(m.sims) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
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
