<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * A dialog, built on the native `<dialog>` element.
 *
 * `showModal()` gives focus trapping, inertness of the page behind, Escape to close and the
 * top layer for free - all of which a div-based modal has to reimplement, and almost always
 * reimplements incompletely. The parts that remain ours are closing on a backdrop click and
 * keeping the open state in sync with the prop.
 *
 * Deliberately not dismissible while `busy`: a dialog that vanishes mid-request leaves the user
 * unable to tell whether what they asked for happened.
 *
 * A form dialog whose primary action is not destructive submits on Enter: its primary button is
 * `type="submit"` and the dialog emits `submit`. It used to swallow the submission, so Enter did
 * nothing in any dialog. A destructive confirmation does not listen for `submit`. Opening focuses
 * the first field or the safe footer action. A read-only dialog with neither starts on its title.
 *
 * `xl` is for a workspace rather than a form - the dashboard's Add widget wizard: about 1200px wide
 * and 90% of the viewport tall on a desktop, the whole screen on a phone. With `fill` the body does
 * not scroll as a whole; the content lays out its own scrolling columns between the fixed header and
 * footer. The other sizes are unchanged.
 */
const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    /** sm for confirmations, md for forms, lg for the permission editor, xl for a workspace. */
    size?: 'sm' | 'md' | 'lg' | 'xl'
    busy?: boolean
    /** The content manages its own scrolling (xl). */
    fill?: boolean
  }>(),
  { size: 'md', busy: false, fill: false },
)

const emit = defineEmits<{ close: []; submit: [] }>()

const { t } = useI18n()

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()

watch(
  [() => props.open, dialog],
  ([open, element]) => {
    if (!element) return
    if (open && !element.open) {
      const field = element.querySelector<HTMLElement>(
        'form > div :is(input:not([type="hidden"]), textarea, select, [role="radio"][tabindex="0"]):not(:disabled):not([aria-disabled="true"])',
      )
      const start = field ?? element.querySelector<HTMLElement>('footer button:not(:disabled)')
        ?? element.querySelector('h2')!
      // Let the native opening steps choose the target before the close button can take focus.
      const hadAutofocus = start.hasAttribute('autofocus')
      if (!hadAutofocus) start.setAttribute('autofocus', '')
      element.showModal()
      if (!hadAutofocus) start.removeAttribute('autofocus')
      if (document.activeElement !== start) start.focus()
    }
    if (!open && element.open) element.close()
  },
  { flush: 'post' },
)

function requestClose(event?: Event) {
  event?.preventDefault()
  if (!props.busy) emit('close')
}

function onSubmit() {
  if (!props.busy) emit('submit')
}

/** A click that lands on the dialog element itself is a click on the backdrop. */
function onBackdropClick(event: MouseEvent) {
  if (event.target === dialog.value) requestClose()
}

onBeforeUnmount(() => dialog.value?.close())

// Literal class strings, so Tailwind finds them.
const widths: Record<string, string> = {
  sm: 'w-[calc(100vw-2rem)] max-w-sm',
  md: 'w-[calc(100vw-2rem)] max-w-lg',
  lg: 'w-[calc(100vw-2rem)] max-w-3xl',
  xl: 'w-[min(1200px,94vw)] max-w-none max-sm:h-dvh max-sm:max-h-dvh max-sm:w-screen max-sm:rounded-none max-sm:border-0',
}
</script>

<template>
  <!--
    m-auto is what centres this, and it is load-bearing rather than cosmetic.

    A modal <dialog> is laid out in the top layer against `inset: 0`, so the user agent centres it
    with `margin: auto`. Tailwind's Preflight resets `margin: 0` on every element, `dialog`
    included, which silently removes that - measured in this app's own stylesheet: computed margin
    `0px`, and the dialog rendered at left 0, top 0, pinned to the corner of the screen. Restoring
    the margin puts it back in the middle.
  -->
  <dialog
    ref="dialog"
    class="m-auto rounded-[var(--radius-lg)] border bg-[var(--c-surface)] p-0 text-[var(--c-text)] shadow-[var(--shadow-md)] backdrop:bg-black/40 backdrop:backdrop-blur-[1px]"
    :class="widths[size]"
    :aria-labelledby="titleId"
    @cancel="requestClose"
    @click="onBackdropClick"
  >
    <form
      method="dialog"
      class="flex flex-col"
      :class="size === 'xl' ? 'h-[min(90dvh,880px)] max-sm:h-dvh' : 'max-h-[85vh]'"
      @submit.prevent="onSubmit"
    >
      <header class="flex items-start justify-between gap-4 border-b px-4 py-3">
        <div class="min-w-0">
          <h2 :id="titleId" tabindex="-1" class="text-sm font-semibold">{{ title }}</h2>
          <p v-if="description" class="mt-0.5 text-xs text-[var(--c-text-muted)]">
            {{ description }}
          </p>
        </div>
        <!-- 32px, not the 21x20 the bare glyph made: a target a thumb can hit. -->
        <button
          type="button"
          class="-mt-1 -me-2 grid size-8 shrink-0 place-items-center rounded-[var(--radius-md)] text-lg leading-none text-[var(--c-text-muted)] transition-[color,background-color,scale] duration-(--duration-press) ease-out motion-safe:enabled:active:scale-[0.97] enabled:hover:bg-[var(--c-surface-hover)] enabled:hover:text-[var(--c-text)] disabled:opacity-40"
          :disabled="busy"
          :aria-label="t('common.close')"
          @click="requestClose()"
        >
          &times;
        </button>
      </header>

      <div
        v-if="$slots.default"
        class="empty:hidden"
        :class="fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto px-4 py-4'"
      >
        <slot />
      </div>

      <footer
        v-if="$slots.actions"
        class="flex items-center justify-end gap-2 border-t bg-[var(--c-surface-sunken)] px-4 py-3"
      >
        <slot name="actions" />
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
/*
  The dialog arrives from the centre: 200ms, opacity and a 3% scale, its backdrop fading with it
  so the two read as one surface. Centred, not from the button that opened it - a dialog is not
  anchored to its trigger. No exit: closing is the reader's own action, and they are already
  looking elsewhere. With reduced motion only the fades remain.
*/
dialog[open] {
  transition:
    opacity var(--duration-dialog) var(--ease-out),
    scale var(--duration-dialog) var(--ease-out);
}

dialog[open]::backdrop {
  transition: opacity var(--duration-dialog) var(--ease-out);
}

@starting-style {
  dialog[open],
  dialog[open]::backdrop {
    opacity: 0;
  }
}

@starting-style {
  :root[data-motion='full'] dialog[open] {
    scale: 0.97;
  }
}
</style>
