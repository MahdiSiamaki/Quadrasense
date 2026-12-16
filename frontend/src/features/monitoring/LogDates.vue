<script setup lang="ts">
import Button from '@/design-system/Button.vue'
import Field from '@/design-system/Field.vue'
import Notice from '@/design-system/Notice.vue'
import { useI18n } from 'vue-i18n'
import DateField from '@/design-system/DateField.vue'
import { addDays, today } from '@/lib/jalali'
import { formatFull } from '@/lib/format'
const start = defineModel<string>('start', { required: true })
const end = defineModel<string>('end', { required: true })
const { t } = useI18n()
function recent(days: number) {
  // The parent propagates a controlled model on its next render.
  const day = today()
  end.value = day
  start.value = addDays(day, 1 - days)
}
</script>

<template>
  <div class="grid grid-cols-2 gap-3">
    <Field v-slot="{ control }" control-id="log-from" :label="t('logs.from')">
      <DateField :id="control.id" v-model="start" class="control w-full" />
    </Field>
    <Field v-slot="{ control }" control-id="log-to" :label="t('logs.to')">
      <DateField :id="control.id" v-model="end" class="control w-full" />
    </Field>
    <div class="col-span-2 flex flex-wrap gap-4">
      <Button v-for="n in [1,7,30]" :key="n" variant="link" size="sm" @click="recent(n)">
        {{ n === 1 ? t('logs.today') : t('logs.recent', { n: formatFull(n) }) }}
      </Button>
      <Notice v-if="start && end && start > end" tone="danger">{{ t('logs.invalid') }}</Notice>
    </div>
  </div>
</template>
