<script setup lang="ts">
/** A table on paper: its first column names, the others count. */
defineProps<{ label: string; head: string[]; rows: string[][] }>()
</script>

<template>
  <table :aria-label="label">
    <thead>
      <tr><th v-for="(words, i) in head" :key="i" scope="col" :class="{ 'text-end': i > 0 }">{{ words }}</th></tr>
    </thead>
    <tbody>
      <tr v-for="(row, i) in rows" :key="i" class="tabular">
        <component :is="j ? 'td' : 'th'" v-for="(cell, j) in row" :key="j" :scope="j ? undefined : 'row'" :class="{ 'text-end': j > 0 }"><bdi>{{ cell }}</bdi></component>
      </tr>
    </tbody>
  </table>
</template>
