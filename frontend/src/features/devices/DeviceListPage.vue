<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import DataTable from '@/design-system/DataTable.vue'
import { param, useFilterAddress } from '@/lib/useFilterAddress'
import FilterResults from '@/design-system/FilterResults.vue'
import Select from '@/design-system/Select.vue'
import Search from '@/design-system/Search.vue'
import Field from '@/design-system/Field.vue'
import FilterBar from '@/design-system/FilterBar.vue'
import { deviceVisit } from './deviceVisit'
import { useI18n } from 'vue-i18n'
import { computed, inject, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import Card from '@/design-system/Card.vue'
import Pagination from '@/design-system/Pagination.vue'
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
import { useModelTags, useSaveSegment, useSegments, type ModelFilter } from '@/api/catalogue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import NameDialog from '@/features/dashboard/components/NameDialog.vue'
import { useRouter } from 'vue-router'
import { filterParts } from './modelFilter'
import ModelFilterFields from './ModelFilterFields.vue'
import HelpTip from '@/design-system/HelpTip.vue'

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
/** LTE, 5G, eSIM, satellite, slots, year and tag (IM-04), then a saved segment (NF-10). */
const more = ref<ModelFilter>({})
const segment = ref('')
const sort = ref<DeviceSort>('bindings')
const descending = ref(true)
const page = ref(1)
const pageSize = 40
const facets = useDeviceFacets()
const STATED = /^(yes|no|unknown)$/
const ALLOWED = { lte: STATED, fiveG: STATED, esim: STATED, satellite: STATED, simSlots: /^(1|2|more)$/, allocatedFrom: /^(19|20)\d\d$/, allocatedTo: /^(19|20)\d\d$/, tag: /^\d{1,9}$/ }
const part = (key: keyof typeof ALLOWED) => computed({ get: () => (more.value[key] ?? '') as string, set: (value) => { more.value = { ...more.value, [key]: value } } })

const { address } = useFilterAddress({
  manufacturer: param(manufacturer),
  deviceType: param(deviceType, undefined, 'type'),
  operatingSystem: param(operatingSystem, undefined, 'os'),
  ...Object.fromEntries((['lte', 'fiveG', 'esim', 'satellite', 'simSlots', 'allocatedFrom', 'allocatedTo', 'tag'] as const).map((key) => [key, param(part(key), (value) => ALLOWED[key].test(value))])),
  segment: param(segment, (value) => /^\d{1,9}$/.test(value)),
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

const router = useRouter()
const { can } = useAuth()
const tags = useModelTags(() => !!more.value.tag)
const segments = useSegments(() => !!segment.value)
const chosen = computed(() => segments.data.value?.find((s) => String(s.id) === segment.value))
/** The filters on screen as a segment: everything but the words searched for, which find one model and not a kind of model. */
const asSegment = computed<ModelFilter>(() => Object.fromEntries(Object.entries({ manufacturer: manufacturer.value, deviceType: deviceType.value, operatingSystem: operatingSystem.value, ...more.value }).filter(([, value]) => value)))
const canSave = computed(() => can(Permission.DashboardCreate) && Object.keys(asSegment.value).length > 0 && !submitted.value && !segment.value)
const saving = reactive({ open: false })
const save = useSaveSegment()
async function saveSegment(named: { name: string; description: string }) {
  try {
    await save.mutateAsync({ ...named, filter: asSegment.value })
    saving.open = false
    await router.push('/devices/segments')
  } catch {
    // Said in the dialog, which stays open.
  }
}

function clearSearch() {
  query.value = ''
  submit()
}
const chips = computed(() => [
  submitted.value && { text: submitted.value, remove: clearSearch },
  manufacturer.value && { text: manufacturer.value, remove: () => { manufacturer.value = '' } },
  deviceType.value && { text: deviceType.value, remove: () => { deviceType.value = '' } },
  operatingSystem.value && { text: operatingSystem.value, remove: () => { operatingSystem.value = '' } },
  ...filterParts(more.value, tags.data.value).map((p) => ({ text: p.text, more: true, remove: () => { for (const key of p.keys) part(key as keyof typeof ALLOWED).value = '' } })),
  segment.value && { text: t('modelFilter.one', { name: t('modelFilter.segment'), value: chosen.value?.name ?? '…' }), more: true, remove: () => { segment.value = '' } },
])

const filters = computed(() => ({
  query: submitted.value || null,
  manufacturer: manufacturer.value || null,
  deviceType: deviceType.value || null,
  operatingSystem: operatingSystem.value || null,
  more: more.value,
  segment: Number(segment.value) || null,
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
  more.value = {}
  segment.value = ''
}

const hasFilters = computed(() => !!submitted.value || !!segment.value || Object.keys(asSegment.value).length > 0)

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
      <template #more><ModelFilterFields v-model="more" v-model:segment="segment" /></template>
      <template #note>
        <p v-if="term.hint" class="mt-2 text-xs text-[var(--c-text-secondary)]">{{ term.hint }}</p>
      </template>
    </FilterBar>
    <FilterResults :count="data?.total" :pending="search.isPlaceholderData.value" :failed="search.isError.value" :revision="search.dataUpdatedAt.value" />
    <NameDialog
      :open="saving.open" :title="t('segments.save')" :description="t('segments.saveText')" initial-name="" :submit-label="t('segments.save')" :busy="save.isPending.value" :error="save.error.value"
      :notes="filterParts(asSegment, tags.data.value).map((p) => p.text)" @close="saving.open = false" @submit="saveSegment"
    />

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
        <Button v-if="canSave" size="sm" @click="save.reset(); saving.open = true">{{ t('segments.save') }}</Button>
      </template>
      <!-- The table loads as its own rows, a page of them, so the note under it does not jump down a screen (R43). -->
      <div v-if="data && data.items.length === 0" class="px-4 py-14 text-center">
            <p class="text-sm text-[var(--c-text-secondary)]">
              {{ t('screens.devices.noDeviceModelsMatch') }}
            </p>
            <Button v-if="hasFilters" @click="clearAll" variant="link" size="sm" wrap class="mt-2">
              {{ t('screens.devices.clearTheFilters') }}
            </Button>
          </div>

          <div v-else class="overflow-x-auto">
            <DataTable
              :label="t('nav.devices')" :rows="data?.items ?? []" :row-key="d => d.tac" compact two-lines
              :loading="search.isPending.value" :loading-rows="pageSize" :failed="search.isError.value" :error="search.error.value"
              @retry="search.refetch()"
            >
              <template #headers>
                <th scope="col" class="text-start font-medium">{{ t('pages.device') }}</th>
                <th scope="col" :class="[sortableClass, 'text-start']" :aria-sort="ariaSort('tac')">
                  <Button @click="sortBy('tac')" class="px-0" variant="ghost" size="sm">
                    {{ t('risk.columns.tac') }}{{ sortMark('tac') }}
                  </Button>
                </th>
                <th scope="col" class="text-start font-medium">{{ t('screens.devices.type') }}</th>
                <th scope="col" :class="columnClass" :aria-sort="ariaSort('bindings')">
                  <Button @click="sortBy('bindings')" class="px-0" variant="ghost" size="sm">
                    {{ t('dashboard.lens.units.bindings') }}{{ sortMark('bindings') }}
                  </Button>
                </th>
                <th scope="col" :class="columnClass" :aria-sort="ariaSort('handsets')">
                  <Button @click="sortBy('handsets')" class="px-0" variant="ghost" size="sm">
                    {{ t('dashboard.lens.units.handsets') }}{{ sortMark('handsets') }}
                  </Button>
                </th>
                <th scope="col" :class="columnClass" :aria-sort="ariaSort('sims')">
                  <Button @click="sortBy('sims')" class="px-0" variant="ghost" size="sm">
                    {{ t('dashboard.cards.risk.deviceTypes.unit.sims') }}{{ sortMark('sims') }}
                  </Button>
                </th>
                <th scope="col" :class="columnClass" :aria-sort="ariaSort('subscribers')">
                  <Button @click="sortBy('subscribers')" class="px-0" variant="ghost" size="sm">
                    {{ t('dashboard.widget.options.numbers') }}{{ sortMark('subscribers') }}
                  </Button>
                </th>
                <th scope="col" :class="columnClass" :aria-sort="ariaSort('lastSeen')">
                  <Button @click="sortBy('lastSeen')" class="px-0" variant="ghost" size="sm">
                    {{ t('screens.devices.lastSeen') }}{{ sortMark('lastSeen') }}
                  </Button>
                </th>
              </template>
              <template #cells="{ row: d }">
                <td>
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
                      <bdi class="truncate-name block! w-fit text-2xs text-[var(--c-text-muted)]">
                        {{
                          isRealDevice(d)
                            ? (d.vendor ?? d.manufacturer ?? t('screens.devices.unknownManufacturer'))
                            : t('screens.devices.imeiIdentifiesNoModel')
                        }}
                      </bdi>
                    </span>
                  </component>
                </td>
                <td class="tabular text-xs text-[var(--c-text-secondary)]">
                  {{ d.tac || '—' }}
                </td>
                <td class="text-xs text-[var(--c-text-secondary)]">
                  {{ d.deviceType ?? '—' }}
                </td>
                <td class="tabular text-end">{{ formatFull(d.bindings) }}</td>
                <td class="tabular text-end text-[var(--c-text-secondary)]">
                  {{ formatFull(d.handsets) }}
                </td>
                <td class="tabular text-end text-[var(--c-text-secondary)]">
                  {{ formatFull(d.sims) }}
                </td>
                <td class="tabular text-end text-[var(--c-text-secondary)]">
                  {{ formatFull(d.subscribers) }}
                </td>
                <td class="tabular whitespace-nowrap text-end text-xs text-[var(--c-text-muted)]">
                  <DateText v-if="d.lastSeen" :value="d.lastSeen" />
                  <span v-else class="inline-flex items-center gap-1">
                    <span>{{ t('screens.devices.dumpOnly') }}</span>
                    <HelpTip article="devices" :label="t('screens.devices.dumpOnly')" :text="t('screens.devices.noDailyFileHasEverNamedA2')" />
                  </span>
                </td>
              </template>
            </DataTable>
          </div>

          <Pagination
            v-if="data && data.total > pageSize"
            class="border-t px-3 py-2"
            :page="data.page"
            :page-size="data.pageSize"
            :total="data.total"
            :loading="search.isFetching.value"
            @update:page="page = $event"
          />
    </Card>

    <p class="text-2xs text-[var(--c-text-muted)]">
      {{ t('screens.devices.estimatedCounts') }}
    </p>
  </div>
</template>
