<script setup lang="ts">
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import FilterResults from '@/design-system/FilterResults.vue'
import Select from '@/design-system/Select.vue'
import Search from '@/design-system/Search.vue'
import Field from '@/design-system/Field.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import { deviceVisit } from './deviceVisit'
import { I18nT, useI18n } from 'vue-i18n'
import { computed, inject, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Pagination from '@/design-system/Pagination.vue'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import DateText from '@/design-system/DateText.vue'
import DeviceImage from './DeviceImage.vue'
import {
  classifyTerm,
  useDeviceFacets,
  useDeviceSearch,
  type DeviceSort,
  type DeviceSummary,
} from '@/api/devices'
import { formatCompact, formatFull } from '@/lib/format'
import { recall, remember } from '@/lib/session-memory'

const { t } = useI18n()

/**
 * The device catalogue: ~98,000 models, searchable by name or by any identifier.
 *
 * **One search box, five kinds of input.** A reader arrives here with a model name, a TAC, an
 * IMEI, an IMSI or a phone number, and making them choose which box to type it into is asking
 * them to classify their own question before they are allowed to ask it. The server classifies
 * instead — by length, which is unambiguous here because TAC, MSISDN, IMEI and IMSI have four
 * distinct lengths in this feed — and the hint under the box says what it decided *before*
 * anything is sent.
 *
 * **Permissions are enforced on the server, and explained here.** Resolving an IMSI needs
 * `lookup.imsi`, a number needs `lookup.subscriber`, an IMEI needs `lookup.imei`. A reader
 * without one gets a plain sentence saying which permission is missing — not an empty list, which
 * would read as "no such SIM" and teach them the data is incomplete when it is not.
 *
 * **No virtualisation, deliberately.** The requirement mentioned it, and it is not needed: the
 * server pages at 40 rows and caps at 100, so the DOM never holds more than a hundred rows of a
 * plain table. A virtual scroller here would add a scroll-position bug surface to solve a problem
 * that pagination has already solved. What made the list fast was the mart — 98,000 rows instead
 * of a 2.35 s aggregate over 295 million — not the rendering.
 */

/*
  Where the reader is lives in the URL - filters, sort and page - so opening a device and coming
  back returns to the same place, and a view can be shared. The search text does not: it can be a
  phone number, an IMSI or an IMEI, and a query string carries those into history, bookmarks and
  every copied link. It is kept per tab in session storage instead (the product owner's choice),
  and forgotten on sign-out.
*/
const SORTS: readonly DeviceSort[] = [
  'bindings', 'handsets', 'sims', 'subscribers', 'model', 'manufacturer', 'tac', 'lastSeen',
]
const SEARCH_KEY = 'devices.search'

const query = ref(recall(SEARCH_KEY))
const submitted = ref(query.value.trim())
const manufacturer = ref('')
const deviceType = ref('')
const operatingSystem = ref('')
const sort = ref<DeviceSort>('bindings')
const descending = ref(true)
const page = ref(1)
const pageSize = 40
const facets = useDeviceFacets()

const { address } = useFilterAddress({
  manufacturer: param(manufacturer),
  deviceType: param(deviceType, undefined, 'type'),
  operatingSystem: param(operatingSystem, undefined, 'os'),
  sort: param(sort, SORTS),
  // Earlier bookmarks use dir. Missing direction follows the selected column.
  descending: {
    read(q) {
      const explicit = q.descending ?? q.dir
      descending.value = explicit === 'asc' || explicit === 'false' ? false
        : explicit === 'desc' || explicit === 'true' ? true : defaultDescending(sort.value)
    },
    write: () => descending.value === defaultDescending(sort.value) ? undefined : String(descending.value),
  },
}, { page, privateFilters: [submitted] })
const visit = inject(deviceVisit)!
watch(address, value => { visit.catalogue = value }, { immediate: true, flush: 'sync' })

function clearSearch() {
  query.value = ''
  submit()
}
const chips = computed(() => [
  submitted.value && { text: submitted.value, remove: clearSearch },
  manufacturer.value && { text: manufacturer.value, remove: () => { manufacturer.value = '' } },
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
  operatingSystem.value && { text: operatingSystem.value, remove: () => { operatingSystem.value = '' } },
])

const filters = computed(() => ({
  query: submitted.value || null,
  manufacturer: manufacturer.value || null,
  deviceType: deviceType.value || null,
  operatingSystem: operatingSystem.value || null,
  sort: sort.value,
  descending: descending.value,
  page: page.value,
  pageSize,
}))

const search = useDeviceSearch(filters)
const data = computed(() => search.data.value ?? null)

/** What the term will be taken to be, said before the request goes out. */
const term = computed(() => classifyTerm(query.value))

function submit() {
  submitted.value = query.value.trim()
  remember(SEARCH_KEY, submitted.value)
}

function clearAll() {
  query.value = ''
  submitted.value = ''
  remember(SEARCH_KEY, '')
  manufacturer.value = ''
  deviceType.value = ''
  operatingSystem.value = ''
}

const hasFilters = computed(
  () => !!(submitted.value || manufacturer.value || deviceType.value || operatingSystem.value),
)

/** Clicking a column sorts by it; clicking the active column reverses it. */
function sortBy(column: DeviceSort) {
  if (sort.value === column) {
    descending.value = !descending.value
  } else {
    sort.value = column
    descending.value = defaultDescending(column)
  }
}

// Counts are interesting from the top, names from A. Defaulting every column to descending would
// make an alphabetical sort start at Z.
function defaultDescending(column: DeviceSort): boolean {
  return !['model', 'manufacturer', 'tac'].includes(column)
}

function sortMark(column: DeviceSort): string {
  if (sort.value !== column) return ''
  return descending.value ? ' ↓' : ' ↑'
}

/**
 * The name to show. Marketing name first, because that is what a device is called.
 *
 * The empty TAC is not a nameless device, it is the *absence* of one: the rows whose IMEI is the
 * source's `000000` sentinel or otherwise malformed. The catalogue lists it only to someone who
 * searched for 000000, labelled the way the dashboard labels it.
 */
function displayName(d: DeviceSummary): string {
  if (!d.tac) return t('buckets.unknownDevice')
  return d.marketingName || d.model || d.brand || t('screens.devices.noModelName')
}

/** Whether this row has a detail page. The unknown bucket has no TAC, so it has no page. */
function isRealDevice(d: DeviceSummary): boolean {
  return d.tac.length > 0
}

// Alignment is left out on purpose and set per column. With `text-end` in here, the TAC header
// carried both `text-end` and `text-start`, and whichever Tailwind emits later wins - not the
// one written last in the template - so the header sat right while its values sat left.
const sortableClass = 'px-3 py-2 font-medium'
const columnClass = `${sortableClass} text-end`

// The sort is a button inside the header, not a click on the header cell: a cell cannot take
// focus, so sorting was mouse-only and screen readers were never told the column was actionable.
const sortButtonClass = 'cursor-pointer select-none font-medium hover:text-[var(--c-text)]'

function ariaSort(column: DeviceSort): 'ascending' | 'descending' | 'none' {
  if (sort.value !== column) return 'none'
  return descending.value ? 'descending' : 'ascending'
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <FilterBar :chips="chips">
      <Field v-slot="{ control }" control-id="device-q" :label="t('screens.devices.searchDevices')">
        <Search v-bind="control" v-model="query" :placeholder="t('dashboard.widget.options.any')" @keydown.enter="submit" @blur="submit" @clear="submit" />
      </Field>
      <Field v-slot="{ control }" :label="t('dashboard.cards.top.headers.manufacturer')">
        <Select v-bind="control" v-model="manufacturer">
          <option value="">{{ t('screens.devices.allManufacturers') }}</option>
          <option v-for="item in facets.data.value?.manufacturers ?? []" :key="item.value" :value="item.value">
            {{ item.value }} ({{ formatCompact(item.models) }})
          </option>
        </Select>
      </Field>
      <Field v-slot="{ control }" :label="t('dashboard.lens.filters.deviceType')">
        <Select v-bind="control" v-model="deviceType">
          <option value="">{{ t('screens.devices.allDeviceTypes') }}</option>
          <option v-for="item in facets.data.value?.deviceTypes ?? []" :key="item.value" :value="item.value">
            {{ item.value }} ({{ formatCompact(item.models) }})
          </option>
        </Select>
      </Field>
      <Field v-slot="{ control }" :label="t('dashboard.form.filters.operatingSystem')">
        <Select v-bind="control" v-model="operatingSystem">
          <option value="">{{ t('screens.devices.allOperatingSystems') }}</option>
          <option v-for="item in facets.data.value?.operatingSystems ?? []" :key="item.value" :value="item.value">
            {{ item.value }} ({{ formatCompact(item.models) }})
          </option>
        </Select>
      </Field>
      <template #note>
        <p v-if="term.hint" class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ term.hint }}</p>
      </template>
    </FilterBar>
    <FilterResults :count="data?.total" :pending="search.isPlaceholderData.value" :failed="search.isError.value" :revision="search.dataUpdatedAt.value" />

    <!--
      What the identifier turned out to be. Shown as its own panel rather than a toast, because it
      is the answer to what the reader asked, not a notification about it.
    -->
    <div
      v-if="data?.resolution?.note"
      class="rounded-[var(--radius-md)] border px-3 py-2 text-sm"
      :class="
        data.resolution.permitted
          ? 'border-[var(--c-border)] text-[var(--c-text-secondary)]'
          : 'border-[var(--c-warning)] text-[var(--c-text)]'
      "
    >
      {{ data.resolution.note }}
    </div>

    <Card flush :class="{ 'opacity-60': search.isPlaceholderData.value }">
      <template #actions>
        <p v-if="data" class="tabular text-xs text-[var(--c-text-secondary)]">
          {{ t('screens.devices.modelTiming', { n: formatFull(data.total), ms: formatFull(data.timing.elapsedMs) }, data.total) }}
        </p>
      </template>
      <AsyncBoundary
        :is-loading="search.isPending.value"
        :is-error="search.isError.value"
        :error="search.error.value"
        min-height="20rem"
        gap="none"
        @retry="search.refetch()"
      >
        <template v-if="data">
          <div v-if="data.items.length === 0" class="px-4 py-14 text-center">
            <p class="text-sm text-[var(--c-text-secondary)]">
              {{ t('screens.devices.noDeviceModelsMatch') }}
            </p>
            <button
              v-if="hasFilters"
              type="button"
              class="mt-2 text-xs text-[var(--c-accent)] hover:underline"
              @click="clearAll"
            >
              {{ t('screens.devices.clearTheFilters') }}
            </button>
          </div>

          <div v-else class="overflow-x-auto">
            <table class="w-full border-collapse text-sm">
              <thead
                class="border-b text-xs text-[var(--c-text-secondary)]"
              >
                <tr>
                  <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('pages.device') }}</th>
                  <th scope="col" :class="[sortableClass, 'text-start']" :aria-sort="ariaSort('tac')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('tac')">
                      {{ t('risk.columns.tac') }}{{ sortMark('tac') }}
                    </button>
                  </th>
                  <th scope="col" class="px-3 py-2 text-start font-medium">{{ t('screens.devices.type') }}</th>
                  <th scope="col" :class="columnClass" :aria-sort="ariaSort('bindings')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('bindings')">
                      {{ t('dashboard.lens.units.bindings') }}{{ sortMark('bindings') }}
                    </button>
                  </th>
                  <th scope="col" :class="columnClass" :aria-sort="ariaSort('handsets')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('handsets')">
                      {{ t('dashboard.lens.units.handsets') }}{{ sortMark('handsets') }}
                    </button>
                  </th>
                  <th scope="col" :class="columnClass" :aria-sort="ariaSort('sims')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('sims')">
                      {{ t('dashboard.cards.risk.deviceTypes.unit.sims') }}{{ sortMark('sims') }}
                    </button>
                  </th>
                  <th scope="col" :class="columnClass" :aria-sort="ariaSort('subscribers')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('subscribers')">
                      {{ t('dashboard.widget.options.numbers') }}{{ sortMark('subscribers') }}
                    </button>
                  </th>
                  <th scope="col" :class="columnClass" :aria-sort="ariaSort('lastSeen')">
                    <button type="button" :class="sortButtonClass" @click="sortBy('lastSeen')">
                      {{ t('screens.devices.lastSeen') }}{{ sortMark('lastSeen') }}
                    </button>
                  </th>
                </tr>
              </thead>

              <tbody>
                <tr
                  v-for="d in data.items"
                  :key="d.tac"
                  class="border-b last:border-0 hover:bg-[var(--c-surface-hover)]"
                >
                  <td class="px-3 py-2">
                    <component
                      :is="isRealDevice(d) ? RouterLink : 'div'"
                      :to="isRealDevice(d) ? `/devices/${d.tac}` : undefined"
                      class="flex items-center gap-3"
                      :class="isRealDevice(d) ? 'hover:text-[var(--c-accent)]' : ''"
                    >
                      <DeviceImage
                        :tac="d.tac"
                        :has-image="d.hasImage"
                        :name="d.vendor ?? d.brand"
                        :device-type="d.deviceType"
                        size="sm"
                      />
                      <span class="min-w-0">
                        <bdi class="truncate-name font-medium">{{ displayName(d) }}</bdi>
                        <span
                          dir="auto" class="block truncate text-2xs text-[var(--c-text-muted)]"
                        >
                          {{
                            isRealDevice(d)
                              ? (d.vendor ?? d.manufacturer ?? t('screens.devices.unknownManufacturer'))
                              : t('screens.devices.imeiIdentifiesNoModel')
                          }}
                        </span>
                      </span>
                    </component>
                  </td>
                  <td class="tabular px-3 py-2 text-xs text-[var(--c-text-secondary)]">
                    {{ d.tac || '—' }}
                  </td>
                  <td class="px-3 py-2 text-xs text-[var(--c-text-secondary)]">
                    {{ d.deviceType ?? '—' }}
                  </td>
                  <td class="tabular px-3 py-2 text-end">{{ formatFull(d.bindings) }}</td>
                  <td class="tabular px-3 py-2 text-end text-[var(--c-text-secondary)]">
                    {{ formatFull(d.handsets) }}
                  </td>
                  <td class="tabular px-3 py-2 text-end text-[var(--c-text-secondary)]">
                    {{ formatFull(d.sims) }}
                  </td>
                  <td class="tabular px-3 py-2 text-end text-[var(--c-text-secondary)]">
                    {{ formatFull(d.subscribers) }}
                  </td>
                  <td
                    class="tabular whitespace-nowrap px-3 py-2 text-end text-xs text-[var(--c-text-muted)]"
                    :title="
                      d.lastSeen
                        ? undefined
                        : t('screens.devices.noDailyFileHasEverNamedA2')
                    "
                  >
                    <DateText :value="d.lastSeen" :empty="t('screens.devices.dumpOnly')" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <Pagination
            v-if="data.total > pageSize"
            class="border-t px-3 py-2"
            :page="data.page"
            :page-size="data.pageSize"
            :total="data.total"
            :loading="search.isFetching.value"
            @update:page="page = $event"
          />
        </template>
      </AsyncBoundary>
    </Card>

    <p class="text-2xs text-[var(--c-text-muted)]">
      <I18nT keypath="screens.devices.modelDefinition" scope="global">
        <template #model><strong>{{ t('screens.devices.model', 1) }}</strong></template>
      </I18nT>
    </p>
  </div>
</template>
