<script lang="ts">
// Paths use a common 24-unit view box. Only directional actions follow the reading direction.
const shapes = {
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M9.5 9.5a2.6 2.6 0 1 1 4.1 2.1Q12 12.5 12 13 M12 16.4h.01',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11.5v4.5 M12 8h.01',
  warning: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z M12 9v4 M12 17h.01',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0 M16 16l5 5',
  down: 'M6 9l6 6 6-6',
  next: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12 M18 6 6 18',
  check: 'M4 12l5 5L20 6',
  filter: 'M3 6h18 M7 12h10 M10 18h4',
  calendar: 'M5 4h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V6q0-2 2-2 M8 2v4 M16 2v4 M3 10h18',
  download: 'M3 15v4q0 2 2 2h14q2 0 2-2v-4 M12 3v12 M7 10l5 5 5-5',
  external: 'M14 3h7v7 M21 3 10 14 M18 13v6q0 2-2 2H5q-2 0-2-2V8q0-2 2-2h6',
  refresh: 'M21 3v5h-5 M3 12a9 9 0 0 1 15-6.7L21 8 M3 21v-5h5 M21 12a9 9 0 0 1-15 6.7L3 16',
  more: 'M5 12h.01 M12 12h.01 M19 12h.01',
  book: 'M12 7c0-3-3-4-5-4H2v15h6q4 0 4 3 0-3 4-3h6V3h-5c-2 0-5 1-5 4v14',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v5l3 2',
  undo: 'M9 4 4 9l5 5 M4 9h11a5.5 5.5 0 1 1 0 11h-4',
  code: 'm8 6-6 6 6 6 M16 6l6 6-6 6',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.8-5.4 2.8 1-6.1-4.4-4.3 6.1-.9Z',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9 M10 20.5a2.3 2.3 0 0 0 4 0',
  flag: 'M5 21V4 M5 4h11l-2 4 2 4H5',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  sparkle: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M5.5 5.5l3 3 M15.5 15.5l3 3 M5.5 18.5l3-3 M15.5 8.5l3-3',
}
export type IconName = keyof typeof shapes
</script>

<script setup lang="ts">
withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 16 })
</script>

<template>
  <svg
    class="shrink-0"
    :class="{ 'rtl:-scale-x-100': name === 'next' || name === 'undo' }"
    aria-hidden="true" focusable="false"
    :width="size" :height="size" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
  >
    <path :d="shapes[name]" />
  </svg>
</template>
