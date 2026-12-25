<script setup lang="ts">
import { provide } from 'vue'
import { useRoute } from 'vue-router'
import { deviceVisit, newVisit } from './deviceVisit'
import DevicesHeader from './DevicesHeader.vue'

const route = useRoute()
// The filters belong to this visit, including trips into a model and back.
// They leave memory when the visitor leaves Devices.
provide(deviceVisit, newVisit())
</script>

<template>
  <DevicesHeader v-if="route.name !== 'device-detail' && route.name !== 'segment-compare'" />
  <RouterView />
</template>
