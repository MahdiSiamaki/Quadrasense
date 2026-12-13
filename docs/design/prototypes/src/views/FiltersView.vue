<script setup lang="ts">
import { stage } from '../useStage'
import EventsNext from './EventsNext.vue'
import EventsToday from './EventsToday.vue'
import MonitoringFrame from './MonitoringFrame.vue'

/** Proposal 3, seen whole: the filters and their table, under the header each version would have. */
</script>

<template>
  <MonitoringFrame :look="stage.v === 'today' ? 'today' : 'one'">
    <EventsToday v-if="stage.v === 'today'" />
    <EventsNext v-else />
  </MonitoringFrame>
</template>
