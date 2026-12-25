<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/design-system/PageHeader.vue'
import { useModelArrivalStatus, useNewModels } from '@/api/modelArrivals'
import { deviceVisit, pageSize, throughDay } from './deviceVisit'

const visit = inject(deviceVisit)!
const { t } = useI18n()
const route = useRoute()
const arrivals = computed(() => route.name === 'new-models')
const segments = computed(() => route.name === 'segments')

const idle = ref(false)
let cancel: (() => void) | undefined
onMounted(() => {
  const request = () => { idle.value = true }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(request)
    cancel = () => window.cancelIdleCallback(id)
  } else {
    const id = window.setTimeout(request, 0)
    cancel = () => window.clearTimeout(id)
  }
})
onBeforeUnmount(() => cancel?.())

// Same query key as the unfiltered first page. A different range must never
// substitute its own total, even while the default list is being refreshed.
const status = useModelArrivalStatus({ enabled: idle })
const ready = computed(() => idle.value && status.data.value?.ready === true)
const defaults = computed(() => ({
  ...throughDay(status.data.value?.dataThrough ?? null, 30),
  knownOnly: true, page: 1, pageSize,
}))
const list = useNewModels(defaults, ready)
const tabs = computed(() => [
  { id: 'devices', label: t('shell.deviceCatalogue'), to: { path: '/devices', query: visit.catalogue } },
  {
    id: 'new-models', label: t('pages.newModels'), to: { path: '/devices/new-models', query: visit.modelAddress },
    quiet: status.data.value?.ready === false,
    count: ready.value && !list.isPlaceholderData.value ? list.data.value?.total : undefined,
  },
  { id: 'segments', label: t('segments.tab'), to: { path: '/devices/segments' } },
])
</script>

<template>
  <PageHeader fresh :title="t('nav.devices')" article="devices" :tabs="tabs" :tab="arrivals ? 'new-models' : segments ? 'segments' : 'devices'"
    :help="segments ? t('segments.help') : arrivals ? t('screens.devices.deviceModelsTheDailyFilesNamedFor') : t('screens.devices.everyDeviceModelOnTheNetworkBy')" />
</template>
