import { nextTick } from 'vue'

/**
 * Back into a form that was refused. Its fields were off while the request ran, and a focused field that is turned off
 * hands the focus to the page: the next key pressed went nowhere.
 *
 * To the field that is wrong, or else to an empty one, or else to the first.
 */
export async function refocus(form: HTMLFormElement | null): Promise<void> {
  // Once the fields are on again, and the one that is wrong says so.
  await nextTick()

  const fields = [...(form?.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])') ?? [])]
  const wrong = fields.find((field) => field.getAttribute('aria-invalid') === 'true')
  const empty = fields.find((field) => field.value === '')
  const target = wrong ?? empty ?? fields[0]
  target?.focus()
}
