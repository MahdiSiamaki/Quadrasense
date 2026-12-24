<script setup lang="ts" generic="T extends string | number | undefined | null">
import { ref, useAttrs } from 'vue'

/** The native part of TextField, also used without its label in a compound Field. */
defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{ type?: string; rows?: number }>(), { type: 'text' })
const model = defineModel<T>({ required: true })
const input = ref<HTMLInputElement | HTMLTextAreaElement>()
defineExpose({ focus: () => input.value?.focus() })

const attrs = useAttrs()
/** Empty, a field with automatic direction runs left to right and tears a Persian hint apart. Until something is typed it runs as the page does. */
const direction = () => (attrs.dir === 'auto' && (model.value ?? '') === '' ? undefined : (attrs.dir as string | undefined))
</script>

<template>
  <textarea
    v-if="rows" ref="input" v-bind="$attrs" v-model="model" :dir="direction()"
    :rows="rows" :data-size="rows > 1 ? 'lg' : undefined"
    class="control w-full py-1"
  />
  <input v-else ref="input" v-bind="$attrs" v-model="model" :dir="direction()" :type="type" class="control w-full" />
</template>
