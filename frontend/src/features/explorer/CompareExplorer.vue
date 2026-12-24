<script setup lang="ts">
import { computed, ref } from 'vue'
import { I18nT, useI18n } from 'vue-i18n'
import { useCaseMarks } from '@/api/cases'
import { useComparison, type Held, type Side } from '@/api/identifierLists'
import Button from '@/design-system/Button.vue'
import Card from '@/design-system/Card.vue'
import DataTable from '@/design-system/DataTable.vue'
import DateText from '@/design-system/DateText.vue'
import Field from '@/design-system/Field.vue'
import FieldInput from '@/design-system/FieldInput.vue'
import IdentifierText from '@/design-system/IdentifierText.vue'
import Notice from '@/design-system/Notice.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'
import CaseMark from '@/features/cases/CaseMark.vue'
import RiskLevelBadge from '@/features/risk/RiskLevelBadge.vue'
import { deviceName } from '@/lib/device-name'
import { formatFull } from '@/lib/format'
import { KIND_PERMISSION, readIdentifier } from './identifier'

/**
 * Two identifiers beside each other (IM-12). What they share comes first: it is why two are looked at together - was one
 * SIM in the other's phone, and at the same time or later? The measures of each follow, in one table.
 */
const emit = defineEmits<{ open: [identifier: string] }>()
const { t } = useI18n()
const { can } = useAuth()

const typed = ref({ first: '', second: '' })
const SIDES = ['first', 'second'] as const
function read(text: string): { value: string | null; problem: string | null; note?: string } {
  const r = readIdentifier(text, 'auto')
  if (!r.ok) return { value: null, problem: r.problem }
  if (r.resolved.prefix) return { value: null, problem: t('screens.explorer.onlyForAComplete15DigitIMSI') }
  return can(KIND_PERMISSION[r.resolved.kind]) ? { value: r.resolved.value, problem: null, note: r.note } : { value: null, problem: KIND_PERMISSION[r.resolved.kind] }
}
const both = computed(() => ({ first: read(typed.value.first), second: read(typed.value.second) }))
const same = computed(() => both.value.first.value !== null && both.value.first.value === both.value.second.value)
const ready = computed(() => both.value.first.value !== null && both.value.second.value !== null && !same.value)

const comparison = useComparison()
const data = computed(() => comparison.data.value)
function run() {
  if (ready.value) comparison.mutate({ first: both.value.first.value!, second: both.value.second.value! })
}
const sides = computed(() => (data.value ? [data.value.first, data.value.second] : []))
const marks = useCaseMarks(() => sides.value.map((s) => ({ kind: s.kind, value: s.value })), () => can(Permission.CaseView))
const markOf = (s: Side) => marks.data.value?.marks.find((m) => m.subject.value === s.value)

const measures = computed(() => [
  { key: 'bindings', label: t('dashboard.lens.units.bindings') },
  { key: 'numbers', label: t('dashboard.widget.options.numbers') },
  { key: 'sims', label: t('dashboard.cards.risk.deviceTypes.unit.sims') },
  { key: 'handsets', label: t('dashboard.lens.units.handsets') },
  { key: 'firstSeen', label: t('dashboard.cards.newModels.headers.firstSeen') },
  { key: 'lastChange', label: t('screens.devices.lastChange') },
  { key: 'device', label: t('identifierList.handset') },
  ...(can(Permission.RiskView) ? [{ key: 'level', label: t('dashboard.cards.risk.overview.column.level') }] : []),
  ...(can(Permission.CaseView) ? [{ key: 'case', label: t('qualityTrend.case') }] : []),
])
const period = (h: Held) => (h.from === null ? (h.to === null ? 'start' : 'startTo') : h.to === null ? 'from' : 'between')
</script>

<template>
  <div class="flex flex-col gap-5">
    <Card>
      <form class="flex flex-wrap items-start gap-3" @submit.prevent="run">
        <Field
          v-for="side in SIDES" :key="side" v-slot="{ control }" class="min-w-[min(18rem,100%)] flex-1" :label="t(`compare.${side}`)" :error="typed[side].trim() ? both[side].problem : null"
          :hint="both[side].note ?? t('screens.explorer.subscriberNumberIMSIICCIDOrIMEI')"
        >
          <FieldInput v-bind="control" v-model="typed[side]" dir="ltr" inputmode="tel" autocomplete="off" spellcheck="false" class="tabular font-mono" />
        </Field>
        <!-- Beside the boxes, not beside their labels: one line of a label and the gap under it. -->
        <div class="text-xs"><Button type="submit" variant="primary" class="mt-[calc(1lh+var(--field-gap))]" :disabled="!ready" :pending="comparison.isPending.value">{{ t('compare.run') }}</Button></div>
      </form>
      <p v-if="same" class="mt-2 text-xs text-[var(--c-warning-text)]">{{ t('compare.same') }}</p>
    </Card>
    <Notice v-if="comparison.isError.value" tone="danger">{{ (comparison.error.value as Error | null)?.message }}</Notice>
    <template v-if="data">
      <Card :title="t('compare.shared')" :flush="data.shared.length > 0">
        <p v-if="!data.shared.length" class="text-sm text-[var(--c-text-secondary)]">{{ t(data.pair ? 'compare.onePhone' : 'compare.nothing') }}</p>
        <div v-else class="relative overflow-x-auto">
          <p v-if="data.pair" class="border-b px-4 py-2 text-sm">{{ t('compare.onePhone') }}</p>
          <DataTable :label="t('compare.shared')" :rows="data.shared" :row-key="(s) => s.kind + s.value" two-lines>
            <template #headers>
              <th scope="col" class="font-medium">{{ t('screens.explorer.identifier') }}</th>
              <th v-for="s in sides" :key="s.value" scope="col" class="font-medium"><IdentifierText :value="s.value" :kind="s.kind" /></th>
              <th scope="col"><span class="sr-only">{{ t('compare.together') }}</span></th>
            </template>
            <template #cells="{ row: s }">
              <th scope="row" class="text-start font-normal">
                <Button variant="link" class="h-auto! border-0! px-0! text-sm!" @click="emit('open', s.value)"><IdentifierText :value="s.value" :kind="s.kind" /></Button>
                <span class="block text-2xs text-[var(--c-text-muted)]">{{ t(`dashboard.cards.risk.list.kind.${s.kind}`) }}<template v-if="s.model"> · <bdi>{{ deviceName(s.brand, s.model) }}</bdi></template></span>
              </th>
              <td v-for="side in SIDES" :key="side">
                <template v-if="period(s[side]) === 'start'">{{ t('compare.start') }}</template>
                <I18nT v-else-if="period(s[side]) === 'from'" keypath="compare.from" scope="global"><template #day><DateText :value="s[side].from" /></template></I18nT>
                <I18nT v-else keypath="compare.between" scope="global">
                  <template #from><DateText v-if="s[side].from" :value="s[side].from" /><template v-else>{{ t('screens.explorer.initialDump') }}</template></template>
                  <template #to><DateText :value="s[side].to" /></template>
                </I18nT>
              </td>
              <td class="text-end">
                <StatusBadge v-if="s.daysApart === 0" tone="warning" compact>{{ t('compare.together') }}</StatusBadge>
                <span v-else class="text-xs text-[var(--c-text-secondary)]">{{ t('compare.apart', { n: formatFull(s.daysApart) }, s.daysApart) }}</span>
              </td>
            </template>
          </DataTable>
          <p v-if="data.more" class="border-t px-4 py-2 text-xs text-[var(--c-text-muted)]">{{ t('compare.more', { n: formatFull(data.more) }) }}</p>
        </div>
      </Card>
      <Card flush>
        <div class="relative overflow-x-auto">
          <DataTable :label="t('looks.two')" :rows="measures" :row-key="(m) => m.key">
            <template #headers>
              <th scope="col" class="w-1/4 font-medium">{{ t('compare.what') }}</th>
              <th v-for="s in sides" :key="s.value" scope="col" class="font-medium">
                <Button variant="link" class="px-0! text-sm!" @click="emit('open', s.value)"><IdentifierText :value="s.value" :kind="s.kind" /></Button>
              </th>
            </template>
            <template #cells="{ row: m }">
              <th scope="row" class="text-start font-normal text-[var(--c-text-secondary)]">{{ m.label }}</th>
              <td v-for="s in sides" :key="s.value" class="tabular">
                <template v-if="!s.found">{{ m.key === 'bindings' ? t('identifierList.notFound') : '' }}</template>
                <template v-else-if="m.key === 'bindings'">{{ formatFull(s.bindings) }} <span class="text-xs text-[var(--c-text-muted)]">{{ t('compare.heldNow', { n: formatFull(s.activeBindings) }) }}</span></template>
                <template v-else-if="m.key === 'numbers'">{{ formatFull(s.numbers) }}</template>
                <template v-else-if="m.key === 'sims'">{{ formatFull(s.sims) }}</template>
                <template v-else-if="m.key === 'handsets'">{{ formatFull(s.handsets) }}</template>
                <template v-else-if="m.key === 'firstSeen'"><template v-if="s.firstSeenIsDumpWindow">{{ t('screens.explorer.initialDump') }}</template><DateText v-else :value="s.firstSeen" /></template>
                <DateText v-else-if="m.key === 'lastChange'" :value="s.lastChange" />
                <bdi v-else-if="m.key === 'device'">{{ deviceName(s.brand, s.model) ?? '—' }}</bdi>
                <template v-else-if="m.key === 'level'"><RiskLevelBadge v-if="s.level" :level="s.level" compact /><template v-else>—</template></template>
                <template v-else><CaseMark v-if="markOf(s)" :mark="markOf(s)!" /><template v-else>—</template></template>
              </td>
            </template>
          </DataTable>
        </div>
      </Card>
    </template>
  </div>
</template>
