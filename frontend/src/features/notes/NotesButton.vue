<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '@/design-system/Button.vue'
import Icon from '@/design-system/Icon.vue'
import NotesDialog from './NotesDialog.vue'

/** The way to the notes from a chart that is not a dashboard card; a card has it in its menu. */
const { t } = useI18n()
const open = ref(false)
</script>

<template>
  <Button variant="ghost" size="sm" @click="open = true"><Icon name="flag" :size="14" />{{ t('notes.open') }}</Button>
  <NotesDialog :open="open" @close="open = false" />
</template>
