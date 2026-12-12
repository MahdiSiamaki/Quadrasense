<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, ref, watch } from 'vue'
import Button from '@/design-system/Button.vue'
import { RouterLink, useRoute, useRouter, type LocationQuery } from 'vue-router'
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
const route = useRoute()
const router = useRouter()

const SORTS: readonly DeviceSort[] = [
  'bindings', 'handsets', 'sims', 'subscribers', 'model', 'manufacturer', 'tac', 'lastSeen',
]
const SEARCH_KEY = 'devices.search'

// The route object is shared, so these watchers also see the navigation that leaves this page -
// to a device, with an empty query - before it unmounts. Acting on it would reset the state the
// reader is coming back to, and write the list's query onto the device page.
const listPath = route.path
const onList = () => route.path === listPath

function text(q: LocationQuery, key: string): string {
  const v = q[key]
  return typeof v === 'string' ? v : ''
}

function readUrl(q: LocationQuery) {
  const sortParam = text(q, 'sort') as DeviceSort
  const sort = SORTS.includes(sortParam) ? sortParam : 'bindings'
  const dir = text(q, 'dir')
  const pageParam = Number.parseInt(text(q, 'page'), 10)
  return {
    manufacturer: text(q, 'manufacturer'),
    deviceType: text(q, 'type'),
    operatingSystem: text(q, 'os'),
    sort,
    descending: dir === 'asc' ? false : dir === 'desc' ? true : defaultDescending(sort),
    page: Number.isFinite(pageParam) && pageParam > 1 ? pageParam : 1,
  }
}

const initial = readUrl(route.query)
const query = ref(recall(SEARCH_KEY))
const submitted = ref(query.value.trim())
const manufacturer = ref(initial.manufacturer)
const deviceType = ref(initial.deviceType)
const operatingSystem = ref(initial.operatingSystem)
const sort = ref<DeviceSort>(initial.sort)
const descending = ref(initial.descending)
const page = ref(initial.page)
const pageSize = 40

/** The URL for the current state; defaults are left out so the plain page stays `/devices`. */
function toUrl(): Record<string, string> {
  const q: Record<string, string> = {}
  if (manufacturer.value) q.manufacturer = manufacturer.value
  if (deviceType.value) q.type = deviceType.value
  if (operatingSystem.value) q.os = operatingSystem.value
  if (sort.value !== 'bindings') q.sort = sort.value
  // The direction is written whenever it is not the one sortBy() would pick, so it survives.
  if (descending.value !== defaultDescending(sort.value)) q.dir = descending.value ? 'desc' : 'asc'
  if (page.value > 1) q.page = String(page.value)
  return q
}

// Set while the state is being taken from the URL, so the page-one rule below does not undo a
// page that came with it. That rule runs synchronously for this reason: a deferred watcher would
// run after the flag is cleared.
let fromUrl = false

watch(
  () => route.query,
  (q) => {
    if (!onList()) return
    const next = readUrl(q)
    if (JSON.stringify(next) === JSON.stringify(readUrl(toUrl()))) return
    fromUrl = true
    manufacturer.value = next.manufacturer
    deviceType.value = next.deviceType
    operatingSystem.value = next.operatingSystem
    sort.value = next.sort
    descending.value = next.descending
    page.value = next.page
    fromUrl = false
  },
)

watch([manufacturer, deviceType, operatingSystem, sort, descending, page], () => {
  if (!onList()) return
  const q = toUrl()
  if (JSON.stringify(readUrl(q)) === JSON.stringify(readUrl(route.query))) return
  void router.replace({ query: q })
})

const facets = useDeviceFacets()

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

/** Any filter or sort change starts from page one; page 7 of a different result is meaningless. */
watch(
  [submitted, manufacturer, deviceType, operatingSystem, sort, descending],
  () => {
    if (!fromUrl) page.value = 1
  },
  { flush: 'sync' },
)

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
    <header>
      <h1 class="text-xl font-semibold tracking-tight">{{ t('nav.devices') }}</h1>
      <p class="mt-0.5 text-sm text-[var(--c-text-secondary)]">
        {{ t('screens.devices.everyDeviceModelOnTheNetworkBy') }}
        <RouterLink to="/devices/new-models" class="ms-1 text-[var(--c-accent)] hover:underline">{{ t('screens.devices.newModels') }}</RouterLink>
      </p>
    </header>

    <Card>
      <form class="flex flex-col gap-3" @submit.prevent="submit">
        <div class="flex flex-wrap items-start gap-3">
          <div class="min-w-0 flex-1">
            <label for="device-q" class="sr-only">{{ t('screens.devices.searchDevices') }}</label>
            <input
              id="device-q"
              v-model="query"
              type="search"
              autocomplete="off"
              :placeholder="t('screens.devices.modelNameBrandTACIMEIIMSIOr')"
              class="w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-3 py-2 text-sm"
            />
            <p
              v-if="term.hint"
              class="mt-1 text-2xs text-[var(--c-text-muted)]"
            >
              {{ term.hint }}
            </p>
          </div>

          <Button type="submit" variant="primary" size="lg">{{ t('screens.audit.search') }}</Button>
        </div>

        <div class="flex flex-wrap items-center gap-2 border-t pt-3">
          <select
            v-model="manufacturer"
            class="max-w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5 text-xs"
            :aria-label="t('dashboard.cards.top.headers.manufacturer')"
          >
            <option value="">{{ t('screens.devices.allManufacturers') }}</option>
            <option v-for="m in facets.data.value?.manufacturers ?? []" :key="m.value" :value="m.value">
              {{ m.value }} ({{ formatCompact(m.models) }})
            </option>
          </select>

          <select
            v-model="deviceType"
            class="max-w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5 text-xs"
            :aria-label="t('dashboard.lens.filters.deviceType')"
          >
            <option value="">{{ t('screens.devices.allDeviceTypes') }}</option>
            <option v-for="t in facets.data.value?.deviceTypes ?? []" :key="t.value" :value="t.value">
              {{ t.value }} ({{ formatCompact(t.models) }})
            </option>
          </select>

          <select
            v-model="operatingSystem"
            class="max-w-full rounded-[var(--radius-md)] border bg-[var(--c-surface)] px-2 py-1.5 text-xs"
            :aria-label="t('dashboard.form.filters.operatingSystem')"
          >
            <option value="">{{ t('screens.devices.allOperatingSystems') }}</option>
            <option v-for="o in facets.data.value?.operatingSystems ?? []" :key="o.value" :value="o.value">
              {{ o.value }} ({{ formatCompact(o.models) }})
            </option>
          </select>

          <button
            v-if="hasFilters"
            type="button"
            class="rounded-[var(--radius-md)] px-2 py-1.5 text-xs text-[var(--c-text-muted)] hover:bg-[var(--c-surface-hover)] hover:text-[var(--c-text)]"
            @click="clearAll"
          >
            {{ t('dateField.clear') }}
          </button>

          <p
            v-if="data"
            class="tabular ms-auto text-2xs text-[var(--c-text-muted)]"
          >
            {{ formatFull(data.total) }} {{ t('screens.devices.model', data.total) }}
            · {{ formatFull(data.timing.elapsedMs) }} {{ t('screens.devices.ms3') }}
          </p>
        </div>
      </form>
    </Card>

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

    <Card flush>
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
      {{ t('screens.devices.aDeviceIsA') }} <strong>{{ t('screens.devices.model', 1) }}</strong>{{ t('screens.devices.identifiedByIts8DigitTACHandset') }}
    </p>
  </div>
</template>
