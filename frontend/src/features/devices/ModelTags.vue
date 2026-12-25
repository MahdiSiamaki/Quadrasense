<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useModelTags, useTagModels, useUntagModel, type ModelTag } from '@/api/catalogue'
import Button from '@/design-system/Button.vue'
import IconButton from '@/design-system/IconButton.vue'
import Select from '@/design-system/Select.vue'
import { Permission, useAuth } from '@/features/auth/useAuth'

/** Our own tags on one model (NF-09): seen by everyone who sees devices, given and taken by whoever keeps the catalogue. */
const props = defineProps<{ tac: string; tags: Pick<ModelTag, 'id' | 'name' | 'meaning'>[] }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const { can } = useAuth()
const canChange = computed(() => can(Permission.CatalogueManage))
const all = useModelTags(canChange)
const give = useTagModels()
const take = useUntagModel()
const adding = ref(false)
const free = computed(() => (all.data.value ?? []).filter((x) => !props.tags.some((y) => y.id === x.id)))
async function add(id: string) {
  adding.value = false
  await give.mutateAsync({ id: Number(id), tacs: [props.tac], source: '', replace: false }).catch(() => null)
  emit('changed')
}
async function remove(id: number) {
  await take.mutateAsync({ id, tac: props.tac }).catch(() => null)
  emit('changed')
}
</script>

<template>
  <div v-if="tags.length || canChange" class="mt-2 flex flex-wrap items-center gap-2" role="group" :aria-label="t('tags.ours')">
    <span v-for="tag in tags" :key="tag.id" :title="tag.meaning" class="inline-flex h-6 items-center gap-1 rounded-full bg-[var(--c-accent-subtle)] px-2.5 text-xs text-[var(--c-accent)]">
      <bdi>{{ tag.name }}</bdi>
      <IconButton v-if="canChange" icon="close" class="-me-1.5" :size="24" :icon-size="12" :label="t('tags.remove', { name: tag.name })" @click="remove(tag.id)" />
    </span>
    <template v-if="canChange">
      <Select v-if="adding" size="sm" autofocus model-value="" :aria-label="t('modelFilter.tag')" @update:model-value="add($event as string)" @blur="adding = false">
        <option value="" disabled>{{ t('screens.explorer.choose') }}</option>
        <option v-for="x in free" :key="x.id" :value="String(x.id)">{{ x.name }}</option>
      </Select>
      <Button v-else-if="free.length" size="sm" variant="ghost" @click="adding = true">+ {{ t('modelFilter.tag') }}</Button>
    </template>
  </div>
</template>
