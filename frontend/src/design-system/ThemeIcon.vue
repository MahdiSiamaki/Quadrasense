<script setup lang="ts">
import { useId } from 'vue'

/**
 * The theme's icon: a sun that becomes a moon - the "theme icon's morph" the design inventory keeps
 * (docs/architecture/21-design-governance.md).
 *
 * One drawing, not two icons swapped. The disc grows and a second, masking disc slides across it
 * to cut the crescent, while the rays turn and draw in towards the centre - so the change reads as
 * the same object moving between two states rather than a picture being replaced. It shows the
 * theme in force now: with System chosen, whichever one the operating system gives.
 *
 * It was the face of the theme switch in the sidebar's foot. Since 2026-12-02 the choice is the
 * account menu's System, Light and Dark (ADR-034), and the drawing sits beside its label.
 * Decorative: the label carries the name. Motion is dropped with the person's animation setting;
 * the drawing still changes.
 *
 * Colours come from the design tokens through currentColor, so it needs no chart-colors
 * resolution: this is CSS painting, not a canvas.
 */
withDefaults(defineProps<{ dark: boolean; size?: number }>(), { size: 16 })

/** Its own mask: the docked sidebar's menu and the drawer's can both draw it. */
const mask = `theme-icon-${useId().replace(/[^\w-]/g, '-')}`
const rays = Array.from({ length: 8 }, (_, i) => i * 45)
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    class="theme-icon shrink-0"
    :class="{ 'is-dark': dark }"
    aria-hidden="true"
  >
    <mask :id="mask">
      <rect x="0" y="0" width="24" height="24" fill="white" />
      <circle class="bite" cx="17" cy="7" r="7.5" fill="black" />
    </mask>

    <!-- The mask sits on the group, so the bite moves in fixed coordinates while the disc
         inside it scales. -->
    <g :mask="`url(#${mask})`">
      <circle class="disc" cx="12" cy="12" r="8.5" fill="currentColor" />
    </g>

    <g class="rays" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <line
        v-for="angle in rays"
        :key="angle"
        x1="12"
        y1="2.5"
        x2="12"
        y2="4.5"
        :transform="`rotate(${angle} 12 12)`"
      />
    </g>
  </svg>
</template>

<style scoped>
.theme-icon {
  /* The words colour, not the dot colour: the light sun was 2.73:1, under the 3:1 an icon needs.
     Now 5.65:1. */
  color: var(--c-warning-text);
  transition: color var(--duration-morph) ease;
}

.theme-icon.is-dark {
  color: var(--c-accent);
}

/*
  Transforms only. Animating r and cx directly would read more simply, but Safari does not treat
  them as animatable CSS properties, and the icon would jump there instead of move.
*/
.disc,
.bite,
.rays {
  transform-box: view-box;
  transform-origin: 12px 12px;
  /* A morph on screen, so ease-in-out. 300ms: the page changes in one frame, and at 500ms the icon
     was still turning half a second later. */
  transition:
    transform var(--duration-morph) var(--ease-in-out),
    opacity 200ms ease;
}

/* Sun: a small disc, the bite moved clear of it, rays out. */
.disc {
  transform: scale(0.59);
}

.bite {
  transform: translate(8px, -8px);
}

/* Moon: the full disc, bitten from the upper right; the rays turn and draw in to nothing. */
.is-dark .disc {
  transform: scale(1);
}

.is-dark .bite {
  transform: translate(0, 0);
}

.is-dark .rays {
  transform: rotate(90deg) scale(0.4);
  opacity: 0;
}

/* Reduced motion: the drawing changes without turning or growing; the colour still fades. */
:root:not([data-motion='full']) .disc,
:root:not([data-motion='full']) .bite,
:root:not([data-motion='full']) .rays {
  transition: opacity 200ms ease;
}
</style>
