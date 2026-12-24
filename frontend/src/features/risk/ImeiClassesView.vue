<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useCaseMarks } from '@/api/cases'
import { useImeiClasses, useImeiClassList, type ImeiClass } from '@/api/imeiClasses'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable, { type DataColumn } from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import Icon from '@/design-system/Icon.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Notice from '@/design-system/Notice.vue'
import Pagination from '@/design-system/Pagination.vue'
import Select from '@/design-system/Select.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseActions from '@/features/cases/CaseActions.vue'
import CaseMark from '@/features/cases/CaseMark.vue'
import IdentifierExportDialog from '@/features/exports/IdentifierExportDialog.vue'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'
import { param, useFilterAddress } from '@/lib/useFilterAddress'

/**
 * Every IMEI in the first class that fits (NF-04): what the data shows, with the reason, and nothing decided.
 *
 * The limit of "many SIMs" is the one thing that can be tried here. Each choice says how many IMEIs it matches before it is
 * made, and one that matches too many cannot be made at all: a regulator's "more than 5" would name a million.
 */
defineProps<{ compact?: boolean; canExport: boolean }>()
const emit = defineEmits<{ drill: [identifier: string] }>()
const { t } = useI18n()
const { can } = useAuth()

const limit = ref<number | null>(null)
const chosen = ref<ImeiClass>('shared')
const page = ref(1)
const typed = ref(0)
useFilterAddress({ class: param(chosen, ['shared', 'unknownModel']), limit: param(typed, (n) => n > 0) }, { page, keep: ['tab'], scope: 'tab', restore: () => { limit.value = typed.value || null } })
watch(limit, (n) => { typed.value = n ?? 0 })

const classes = useImeiClasses(limit)
const data = computed(() => classes.data.value)
const request = computed(() => ({ class: chosen.value, limit: limit.value, page: page.value, pageSize: 25 }))
const list = useImeiClassList(request, () => can(Permission.LookupImei))
const rows = computed(() => list.data.value?.rows ?? [])
const marks = useCaseMarks(() => rows.value.map((r) => ({ kind: 'imei' as const, value: r.imei })), () => !list.data.value?.masked && can(Permission.CaseView))
const markOf = (imei: string) => marks.data.value?.marks.find((m) => m.subject.value === imei) ?? null
const why = (c: ImeiClass) => t(`imeiClasses.why.${c}`, { n: formatFull(data.value?.limit ?? 0) })
const listable = (c: ImeiClass, count: number | null) => (c === 'shared' || c === 'unknownModel') && !!count
const columns = computed<DataColumn[]>(() => [
  { key: 'imei', label: t('dashboard.cards.risk.list.kind.imei'), rowHeader: true },
  { key: 'model', label: t('imeiClasses.model'), flexible: true },
  { key: 'sims', label: t('imeiClasses.sims'), numeric: true },
  { key: 'last', label: t('screens.devices.lastChange'), nowrap: true },
  { key: 'case', label: t('qualityTrend.case') },
])
const asking = ref(false)
</script>

<template>
  <div class="flex flex-col gap-4">
    <Notice>{{ t('imeiClasses.notice') }}</Notice>
    <AsyncBoundary :is-loading="classes.isPending.value" :is-error="classes.isError.value" :error="classes.error.value" min-height="18rem" @retry="classes.refetch()">
      <Card v-if="data" flush>
        <div class="relative overflow-x-auto">
          <DataTable :label="t('imeiClasses.tab')" :rows="data.classes" :row-key="(c) => c.class" :selected="(c) => c.class === chosen" two-lines>
            <template #headers>
              <th scope="col" class="font-medium">{{ t('imeiClasses.class') }}</th>
              <th scope="col" class="text-end font-medium">{{ t('imeiClasses.imeis') }}</th>
            </template>
            <template #cells="{ row: c }">
              <th scope="row" class="text-start font-normal">
                <Button v-if="listable(c.class, c.imeis)" variant="link" class="h-auto! border-0! px-0! text-sm!" :aria-pressed="c.class === chosen" @click="chosen = c.class">{{ t(`imeiClasses.name.${c.class}`) }}</Button>
                <span v-else class="font-medium">{{ t(`imeiClasses.name.${c.class}`) }}</span>
                <span class="block text-2xs text-[var(--c-text-muted)]">{{ why(c.class) }}</span>
              </th>
              <td class="tabular text-end">{{ c.imeis === null ? '—' : formatFull(c.imeis) }}</td>
            </template>
          </DataTable>
        </div>
        <div class="flex flex-col gap-1 border-t px-4 py-2 text-2xs text-[var(--c-text-muted)]">
          <p>{{ t('imeiClasses.order') }}</p>
          <p>
            <I18nT keypath="imeiClasses.notHandsets" scope="global">
              <template #n>{{ formatFull(data.notHandsets) }}</template>
              <template #link><RouterLink to="/quality" class="text-[var(--c-accent)] hover:underline">{{ t('nav.quality') }}</RouterLink></template>
            </I18nT>
          </p>
        </div>
      </Card>

      <Card v-if="data && can(Permission.LookupImei)" flush>
        <header class="flex flex-wrap items-end gap-x-6 gap-y-3 border-b px-4 py-3">
          <div class="min-w-0">
            <h2 class="text-sm font-semibold">{{ t(`imeiClasses.name.${chosen}`) }}</h2>
            <p class="tabular text-xs text-[var(--c-text-secondary)]">{{ list.data.value ? t('imeiClasses.listTitle', { n: formatFull(list.data.value.total) }, list.data.value.total) : '…' }}</p>
          </div>
          <Field v-if="chosen === 'shared'" v-slot="{ control }" :label="t('imeiClasses.limit')" class="w-64">
            <Select v-bind="control" :model-value="data.limit" @update:model-value="limit = $event === data.configured ? null : ($event ?? null)">
              <option v-for="l in data.limits" :key="l.limit" :value="l.limit" :disabled="l.imeis > data.most">
                {{ l.imeis > data.most ? t('imeiClasses.refused', { n: formatFull(l.limit), count: formatFull(l.imeis) }) : t('imeiClasses.option', { n: formatFull(l.limit), count: formatFull(l.imeis) }, l.imeis) }}
              </option>
            </Select>
          </Field>
          <p v-if="chosen === 'shared'" class="max-w-md flex-1 text-2xs text-pretty text-[var(--c-text-muted)]">{{ t('imeiClasses.most', { n: formatFull(data.most) }) }}</p>
          <Button v-if="canExport" class="ms-auto" :disabled="!list.data.value?.total || list.data.value.masked" @click="asking = true"><Icon name="download" :size="15" />{{ t('dashboard.page.export') }}</Button>
        </header>
        <div class="relative overflow-x-auto">
          <DataTable
            :columns="columns" :label="t(`imeiClasses.name.${chosen}`)" :rows="rows" :row-key="(r) => r.imei" compact two-lines
            :detail-label="(r) => t('riskTable.details', { id: r.imei, row: '' })" :reset-key="`${chosen}${data.limit}${page}`"
            :loading="list.isPending.value" :failed="list.isError.value" :error="list.error.value" @retry="list.refetch()"
          >
            <template #cell="{ row: r, column }">
              <Button v-if="column.key === 'imei' && !list.data.value?.masked" variant="link" class="px-0! text-sm!" @click="emit('drill', r.imei)"><IdentifierText :value="r.imei" kind="imei" /></Button>
              <IdentifierText v-else-if="column.key === 'imei'" :value="r.imei" />
              <template v-else-if="column.key === 'model'">
                <bdi v-if="r.model" class="truncate-name block! w-fit">{{ deviceName(r.brand, r.model) }}</bdi>
                <span v-else class="text-[var(--c-text-muted)]">{{ t('imeiClasses.noModel') }}</span>
                <bdi v-if="r.deviceType" class="block w-fit text-2xs text-[var(--c-text-muted)]">{{ r.deviceType }}</bdi>
              </template>
              <span v-else-if="column.key === 'sims'" class="font-semibold">{{ formatFull(r.sims) }}</span>
              <DateText v-else-if="column.key === 'last'" :value="r.lastChange" />
              <CaseMark v-else-if="markOf(r.imei)" :mark="markOf(r.imei)!" />
            </template>
            <template #detail="{ row: r }">
              <div class="flex flex-wrap items-center gap-2 ps-8"><CaseActions :subject="{ kind: 'imei', value: r.imei }" :origin="{ source: 'imeiClass', imeiClass: chosen }" :mark="markOf(r.imei)" /></div>
            </template>
          </DataTable>
        </div>
        <Pagination v-if="list.data.value" :page="page" :page-size="25" :total="list.data.value.total" :loading="list.isFetching.value" @update:page="page = $event" />
      </Card>
    </AsyncBoundary>
    <IdentifierExportDialog
      v-if="list.data.value" :open="asking" :request="{ source: 'imeiClass', class: chosen, limit }" :subject="{ source: 'imeiClass', class: chosen }" :identifiers="['imei']"
      :rows="list.data.value.total" :file-name="`imei-class-${chosen}.csv`" @close="asking = false"
    />
  </div>
</template>
