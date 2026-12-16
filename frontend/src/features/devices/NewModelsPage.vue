<script setup lang="ts">
import { I18nT, useI18n } from 'vue-i18n'
import { computed, ref, useId, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useDeviceFacets } from '@/api/devices'
import { modelReadiness, networkAgeText, useModelArrivals, useModelArrivalStatus, useNewModels } from '@/api/modelArrivals'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import DateField from '@/design-system/DateField.vue'
import DateText from '@/design-system/DateText.vue'
import Pagination from '@/design-system/Pagination.vue'
import SegmentedControl from '@/design-system/SegmentedControl.vue'
import { control, miniLabel } from '@/features/explorer/ui'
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

const grain = ref<'month' | 'week'>('month')
const arrivals = useModelArrivals(grain, ready)

type Preset = '7' | '30' | '90' | 'custom'
const PRESETS: Array<{ value: Preset; label: string }> = [
  { value: '7', get label() { return t('screens.devices.last7Days') } },
  { value: '30', get label() { return t('screens.devices.last30Days') } },
  { value: '90', get label() { return t('screens.devices.last90Days') } },
  { value: 'custom', get label() { return t('screens.devices.custom') } },
]
const formId = useId()
const preset = ref<Preset>('30')
const from = ref('')
const to = ref('')
const brand = ref('')
const deviceType = ref('')
const knownOnly = ref(true)
const page = ref(1)
const pageSize = 50

function daysBefore(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

const through = computed(() => status.data.value?.dataThrough ?? null)
const range = computed(() => {
  if (!through.value) return { from: undefined, to: undefined }
  if (preset.value === 'custom') return { from: from.value || undefined, to: to.value || undefined }
  return { from: daysBefore(through.value, Number(preset.value) - 1), to: through.value }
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
watch([preset, from, to, brand, deviceType, knownOnly], () => (page.value = 1))

const result = computed(() => list.data.value ?? null)
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <RouterLink to="/devices" class="text-xs text-[var(--c-accent)] hover:underline">{{ t('screens.devices.devices') }}</RouterLink>
        <h1 class="mt-1 text-xl font-semibold tracking-tight">{{ t('pages.newModels') }}</h1>
        <p class="mt-0.5 max-w-3xl text-sm text-[var(--c-text-secondary)]">
          {{ t('screens.devices.deviceModelsTheDailyFilesNamedFor') }}
        </p>
      </div>
      <p
        v-if="through"
        class="tabular inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-[var(--c-text-secondary)]"
      >
        <span>{{ t('dashboard.cards.freshness.dataThrough') }} <DateText :value="through" /></span>
      </p>
    </header>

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

        <div class="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <span :class="miniLabel">{{ t('dashboard.cards.newModels.headers.firstSeen') }}</span>
            <SegmentedControl
              v-model="preset"
              class="mt-1"
              :options="PRESETS"
              :label="t('dashboard.cards.newModels.headers.firstSeen')"
            />
          </div>
          <template v-if="preset === 'custom'">
            <div>
              <label :for="`${formId}-from`" :class="miniLabel">{{ t('screens.users.from') }}</label>
              <DateField :id="`${formId}-from`" v-model="from" :class="[control, 'mt-1']" :max="through ?? undefined" />
            </div>
            <div>
              <label :for="`${formId}-to`" :class="miniLabel">{{ t('screens.devices.to') }}</label>
              <DateField :id="`${formId}-to`" v-model="to" :class="[control, 'mt-1']" :max="through ?? undefined" />
            </div>
          </template>
          <label>
            <span :class="miniLabel">{{ t('risk.columns.brand') }}</span>
            <input v-model="brand" type="search" :placeholder="t('screens.devices.anyBrand')" :class="[control, 'mt-1 w-40']" maxlength="100" />
          </label>
          <!-- Capped at the row: the longest device type would otherwise widen a phone's page. -->
          <label class="max-w-full min-w-0">
            <span :class="miniLabel">{{ t('dashboard.lens.filters.deviceType') }}</span>
            <select v-model="deviceType" :class="[control, 'mt-1 w-full']">
              <option value="">{{ t('screens.devices.allDeviceTypes') }}</option>
              <option v-for="t in facets.data.value?.deviceTypes ?? []" :key="t.value" :value="t.value">{{ t.value }}</option>
            </select>
          </label>
          <label class="inline-flex items-center gap-2 text-xs text-[var(--c-text-secondary)]">
            <input v-model="knownOnly" type="checkbox" />
            {{ t('dashboard.widget.labels.knownToGsmaOnly') }}
          </label>
        </div>

        <Card flush>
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
