<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import Notice from '@/design-system/Notice.vue'
import StatusBadge from '@/design-system/StatusBadge.vue'
import DataTable from '@/design-system/DataTable.vue'
import FilterResults from '@/design-system/FilterResults.vue'
import { serviceText } from '@/i18n/service'
import { useI18n } from 'vue-i18n'
import { computed, ref } from 'vue'
import { useBands, type PlanningBandRow, type PlanningClass, type PlanningFilter } from '@/api/planning'
import Card from '@/design-system/Card.vue'
import { formatFull, formatPercent } from '@/lib/format'
import OurBandsCard from './OurBandsCard.vue'
import PlanningBreakdown from './PlanningBreakdown.vue'
import HelpTip from '@/design-system/HelpTip.vue'

const { t } = useI18n()

/**
 * N2 - the LTE and NR bands the models on the network list, matched against the operator's own
 * bands (docs/architecture/19-network-planning.md).
 *
 * Per model, from the delivery's per-model mart: a number holding two models is counted under each,
 * so the rows of a block need not add up to anything, and the figures are estimated. The operator's own
 * bands are entered on this page (IM-14); until then nothing is matched and the page says so.
 */
const props = defineProps<{
  run: number
  filter: PlanningFilter
  canExport: boolean
  canOpenDevice: boolean
}>()

const bands = useBands(() => props.run, () => props.filter, true)
const data = computed(() => bands.data.value ?? null)

/** The class the breakdown below shows: a match class, an architecture, or one band ("lte-3"). */
const chosen = ref('lte-3')
const chosenLabel = computed(() => {
  const d = data.value
  if (!d) return ''
  const named = [...d.lteMatch, ...d.nrMatch, ...d.architecture, d.ambiguous].find((c) => c.class === chosen.value)
  if (named) return serviceText(named.label)
  const [tech, band] = chosen.value.split('-')
  return tech === 'nr' ? t('screens.planning.modelsListingN', { v0: band }) : t('screens.planning.modelsListingLTEBand', { v0: band })
})

function bandName(b: PlanningBandRow) {
  return b.technology === 'nr' ? `n${b.band}` : t('screens.planning.band2', { v0: b.band })
}

const blocks = computed(() => {
  const d = data.value
  if (!d) return []
  // Without our bands there is nothing to match against, and the card above already asks for them.
  return [
    { get title() { return t('screens.planning.lteModelsAgainstTheOperatorSLTE') }, rows: d.lteMatch, get empty() { return t('screens.planning.theOperatorSLTEBandsAreNot') } },
    { get title() { return t('screens.planning.label5gModelsAgainstTheOperatorSNR') }, rows: d.nrMatch, get empty() { return t('screens.planning.theOperatorSNRBandsAreNot') } },
    { get title() { return t('screens.planning.label5gModelsSAAndNSAAsTheir') }, rows: d.architecture, get empty() { return t('screens.planning.no5GModel') } },
  ].filter((block) => block.rows !== d.lteMatch && block.rows !== d.nrMatch || block.rows.length > 0) satisfies { title: string; rows: PlanningClass[]; empty: string }[]
})
</script>

<template>
  <div class="flex flex-col gap-4" :class="{ 'opacity-60': bands.isPlaceholderData?.value }">
    <FilterResults :count="data?.totalNumbers" :pending="bands.isPlaceholderData?.value" :revision="bands.dataUpdatedAt?.value" />
    <Notice v-if="bands.isError.value" tone="danger">{{ t('dashboard.cards.risk.overview.notAvailable') }}</Notice>
    <template v-else-if="data">
      <OurBandsCard :lte="data.operatorLte" :nr="data.operatorNr" />
      <div v-for="n in data.noData" :key="n.topic" class="rounded-[var(--radius-md)] border bg-[var(--c-surface-sunken)] px-4 py-3 text-xs">
        <p class="font-medium">{{ t('screens.planning.missingTopic', { topic: serviceText(n.topic) }) }}</p>
        <p class="mt-0.5 text-[var(--c-text-secondary)]">{{ serviceText(n.reason) }}</p>
      </div>

      <p class="text-2xs text-[var(--c-text-muted)]">
        {{ t('screens.planning.perModelScope', { total: formatFull(data.totalNumbers) }) }}
      </p>

      <div class="grid gap-3" :class="{ 'lg:grid-cols-3': blocks.length > 1 }">
        <Card v-for="block in blocks" :key="block.title" :title="block.title" flush>
          <DataTable :label="block.title" :rows="block.rows" :row-key="c => c.class" compact>
            <template #cells="{ row: c }">
              <td>
                <Button
                  :class="chosen === c.class ? 'font-medium text-[var(--c-accent)]' : ''"
                  @click="chosen = c.class"
                  variant="link"
                  size="sm"
                  wrap
                >
                  {{ serviceText(c.label) }}
                </Button>
              </td>
              <td class="tabular text-end">{{ formatFull(c.numbers) }}</td>
              <td class="tabular text-end text-[var(--c-text-muted)]">{{ formatPercent(c.sharePercent) }}</td>
            </template>
            <template #summary v-if="!block.rows.length">
              <td class="text-[var(--c-text-muted)]">{{ block.empty }}</td>
            </template>
          </DataTable>
        </Card>
      </div>
      <p class="text-2xs text-[var(--c-text-muted)]">
        <Button
          class="h-auto! border-0! px-0! text-2xs!"
          :class="chosen === 'ambiguous' ? 'font-medium text-[var(--c-accent)]' : ''"
          @click="chosen = 'ambiguous'"
          variant="link"
          size="sm"
          wrap
        >
          {{ t('screens.planning.ambiguousBand', { n: formatFull(data.ambiguous.numbers) }, data.ambiguous.numbers) }}
        </Button>
        {{ t('screens.planning.keptVerbatim') }}
      </p>

      <div class="grid gap-3 lg:grid-cols-2">
        <Card v-for="list in [{ title: t('phrases.bandLte'), rows: data.lteBands }, { title: t('phrases.bandNr'), rows: data.nrBands }]" :key="list.title" :title="list.title" flush>
          <div class="max-h-96 overflow-y-auto">
            <DataTable :label="list.title" :rows="list.rows" :row-key="b => b.band" compact>
              <template #headers>
                <th scope="col" class="font-medium">{{ t('screens.planning.band') }}</th>
                <th scope="col" class="text-end font-medium"><span class="inline-flex items-center gap-1"><span>{{ t('screens.planning.numbersEstimated') }}</span><HelpTip article="planning" :label="t('screens.planning.numbersEstimated')" :text="t('screens.planning.numbersHoldingAModelThatListsThe')" /></span></th>
                <th scope="col" class="text-end font-medium">{{ t('common.share') }}</th>
                <th scope="col" class="text-end font-medium"><span class="inline-flex items-center gap-1"><span>{{ t('dashboard.widget.options.handsetsEstimated') }}</span><HelpTip article="planning" :label="t('dashboard.widget.options.handsetsEstimated')" :text="t('screens.planning.distinctIMEIsEstimated')" /></span></th>
              </template>
              <template #cells="{ row: b }">
                <td>
                  <Button
                    :class="chosen === `${b.technology}-${b.band}` ? 'font-medium text-[var(--c-accent)]' : ''"
                    @click="chosen = `${b.technology}-${b.band}`"
                    variant="link"
                    size="sm"
                    wrap
                  >
                    {{ bandName(b) }}
                  </Button>
                  <StatusBadge v-if="b.operator" compact :dot="false">{{ t('screens.planning.operator') }}</StatusBadge>
                </td>
                <td class="tabular text-end">{{ formatFull(b.numbers) }}</td>
                <td class="tabular text-end text-[var(--c-text-muted)]">{{ formatPercent(b.sharePercent) }}</td>
                <td class="tabular text-end">{{ formatFull(b.handsets) }}</td>
              </template>
              <template #summary v-if="!list.rows.length">
                <td colspan="4" class="text-[var(--c-text-muted)]">{{ t('screens.planning.noModelListsOne') }}</td>
              </template>
            </DataTable>
          </div>
        </Card>
      </div>

      <Card :title="t('screens.planning.whoHoldsWhat', { v0: chosenLabel })">
        <PlanningBreakdown
          view="bands"
          :planning-class="chosen"
          :run="run"
          :filter="filter"
          :can-export="canExport"
          :can-open-device="canOpenDevice"
        />
      </Card>
    </template>
    <p v-else class="py-10 text-center text-2xs text-[var(--c-text-muted)]">{{ t('dashboard.sharing.loading') }}</p>
  </div>
</template>
