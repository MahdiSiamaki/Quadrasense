<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlanningBrands } from '@/api/planning'
import AsyncBoundary from '@/design-system/AsyncBoundary.vue'
import Card from '@/design-system/Card.vue'
import Field from '@/design-system/Field.vue'
import Select from '@/design-system/Select.vue'
import { formatFull, formatMonth } from '@/lib/format'
import BrandsTable from './BrandsTable.vue'

/**
 * NF-08 - which brands keep their customers, on Planning's Lifecycle tab: of the people who changed a handset
 * of a brand, how many took that brand again, and whom the rest went to.
 */
const props = defineProps<{ run: number; filtered: boolean }>()
const { t } = useI18n()
const month = ref('')
const brands = usePlanningBrands(() => props.run, () => month.value || null, () => !props.filtered)
const data = computed(() => brands.data.value ?? null)
</script>

<template>
  <Card :title="t('brands.title')" :subtitle="t('brands.subtitle')">
    <template v-if="!filtered && data?.built" #actions>
      <Field v-slot="{ control }" :label="t('dateField.month')" hide-label>
        <Select v-bind="control" v-model="month">
          <option value="">{{ t('brands.allMonths') }}</option>
          <option v-for="m in data.months" :key="m" :value="m">{{ formatMonth(m) }}</option>
        </Select>
      </Field>
    </template>
    <p v-if="filtered" class="py-4 text-xs text-[var(--c-text-secondary)]">{{ t('brands.unfilteredOnly') }}</p>
    <AsyncBoundary
      v-else :is-loading="brands.isPending.value" :is-error="brands.isError.value" :error="brands.error.value"
      min-height="16rem" @retry="brands.refetch()"
    >
      <p v-if="data && !data.built" class="py-4 text-xs text-[var(--c-text-secondary)]">{{ t('screens.planning.notBuiltForThisDeliveryYet') }}</p>
      <template v-else-if="data">
        <BrandsTable :rows="data.rows" :class="{ 'opacity-60': brands.isPlaceholderData.value }" />
        <p class="mt-2 text-xs text-[var(--c-text-secondary)]">
          {{ t('brands.basis', { n: formatFull(data.changes) }, data.changes) }}
          {{ t('brands.sameModel', { n: formatFull(data.sameModel) }, data.sameModel) }}
        </p>
      </template>
    </AsyncBoundary>
  </Card>
</template>
