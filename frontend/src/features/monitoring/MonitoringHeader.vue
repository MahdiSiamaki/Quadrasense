<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuth } from '@/features/auth/useAuth'
import { monitorSections } from './sections'
import { useRoute } from 'vue-router'
import PageHeader from '@/design-system/PageHeader.vue'

defineProps<{ help?: string; logs?: boolean }>()
const route = useRoute()
const { can } = useAuth()
const { t } = useI18n()
const tabs = computed(() => monitorSections.filter(s => can(s.permission)).map(s => ({
  id: s.path, label: t(s.title), to: '/monitoring/' + s.path,
})))
</script>

<template>
  <PageHeader :title="t('nav.monitoring')" :tabs="tabs" :tab="route.path.split('/').at(-1)"
    :help="logs ? t('shell.logHelp') : help" :article="logs ? 'logs' : 'monitoring'">
    <template #actions><slot /></template>
  </PageHeader>
</template>
