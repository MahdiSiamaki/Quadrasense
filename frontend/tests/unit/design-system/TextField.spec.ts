import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import FieldInput from '@/design-system/FieldInput.vue'
import TextField from '@/design-system/TextField.vue'
import { i18n } from '@/i18n'

/* A password's reveal button, and focus on a field that arrives with the next step of a form. */
describe('a revealable password field', () => {
  function field(modelValue = 'secret') {
    return mount(TextField, {
      props: { label: 'Password', type: 'password', revealable: true, modelValue },
    })
  }

  it('starts hidden, and says what the button will do', () => {
    const w = field()

    expect(w.find('input').attributes('type')).toBe('password')
    expect(w.find('button').attributes('aria-label')).toBe('Show password')
    expect(w.find('button').attributes('aria-pressed')).toBe('false')
  })

  it('shows and hides', async () => {
    const w = field()

    await w.find('button').trigger('click')
    expect(w.find('input').attributes('type')).toBe('text')
    expect(w.find('button').attributes('aria-label')).toBe('Hide password')
    expect(w.find('button').attributes('aria-pressed')).toBe('true')

    await w.find('button').trigger('click')
    expect(w.find('input').attributes('type')).toBe('password')
  })

  it('goes back to hidden when the field is cleared, as a failed sign-in clears it', async () => {
    const w = field()

    await w.find('button').trigger('click')
    await w.setProps({ modelValue: '' })
    await nextTick()

    expect(w.find('input').attributes('type')).toBe('password')
  })

  it('is a plain button that cannot submit the form it sits in', () => {
    expect(field().find('button').attributes('type')).toBe('button')
  })

  it('has no button unless asked for one', () => {
    const w = mount(TextField, { props: { label: 'Password', type: 'password', modelValue: '' } })

    expect(w.find('button').exists()).toBe(false)
  })
})

describe('the direction of what is typed', () => {
  afterEach(() => {
    i18n.global.locale.value = 'en'
  })

  const field = (props: Partial<InstanceType<typeof TextField>['$props']>) => {
    const w = mount(TextField, { props: { label: 'Field', modelValue: '', ...props } })
    return { box: w.find('input').element.parentElement!, input: w.find('input') }
  }

  it('is left to right for a password, an address, a number, a code and a Latin field, box and button with it', () => {
    const always = [{ type: 'password' }, { type: 'email' }, { type: 'tel' }, { type: 'url' }, { code: true }, { latin: true }]
    for (const props of always) {
      const { box, input } = field({ ...props, modelValue: 'x' })
      expect(box.getAttribute('dir'), JSON.stringify(props)).toBe('ltr')
      expect(input.attributes('dir')).toBeUndefined()
    }
  })

  it('follows the first letter of anything else, and the page while there is none', () => {
    expect(field({ modelValue: 'سلام' }).input.attributes('dir')).toBe('auto')
    expect(field({ modelValue: 'hello' }).input.attributes('dir')).toBe('auto')
    expect(field({ placeholder: 'همه' }).input.attributes('dir')).toBeUndefined()
    expect(field({ modelValue: 'hello' }).box.getAttribute('dir')).toBeNull()
  })

  // "Automatic" of an empty field is left to right: the hint about 2G and 3G in the reason for a file stood torn apart.
  it.each([undefined, 2])('is the page\'s in an empty field on its own, one line or several (%s), so that a Persian hint keeps its order', async (rows) => {
    const view = mount(FieldInput, { props: { modelValue: '', rows }, attrs: { dir: 'auto', placeholder: 'مثلاً مهاجرت از 2G و 3G' } })
    const input = view.get(rows ? 'textarea' : 'input')
    expect(input.attributes('dir')).toBeUndefined()
    await view.setProps({ modelValue: 'سلام' })
    expect(input.attributes('dir')).toBe('auto')
    await view.setProps({ modelValue: '' })
    expect(input.attributes('dir')).toBeUndefined()
    expect(mount(FieldInput, { props: { modelValue: '', rows }, attrs: { dir: 'ltr' } }).get(rows ? 'textarea' : 'input').attributes('dir')).toBe('ltr')
  })

  it('is left to right in a Latin field before anything is typed', () => {
    expect(field({ latin: true }).box.getAttribute('dir')).toBe('ltr')
  })

  it('is its own for the hint and the error, either of which may be the server speaking English', () => {
    const line = (props: object) => mount(TextField, { props: { label: 'x', modelValue: '', ...props } }).find('p > bdi')
    expect(line({ hint: 'At least 12 characters.' }).text()).toBe('At least 12 characters.')
    expect(line({ hint: 'x', error: 'Too short.' }).text()).toBe('Too short.')
  })

  it('puts the reveal button where the text ends, whichever way the page reads', () => {
    const w = mount(TextField, { props: { label: 'Password', type: 'password', revealable: true, modelValue: 'x' } })
    expect(w.find('button').classes()).toEqual(expect.arrayContaining(['end-0', 'rounded-e-[var(--radius-md)]']))
    expect(w.find('input').classes()).toContain('pe-9')
  })

  it('names the reveal button in Persian', async () => {
    i18n.global.locale.value = 'fa'
    const w = mount(TextField, { props: { label: 'x', type: 'password', revealable: true, modelValue: 'x' } })
    expect(w.find('button').attributes('aria-label')).toBe('نمایش رمز عبور')
    await w.find('button').trigger('click')
    expect(w.find('button').attributes('aria-label')).toBe('پنهان کردن رمز عبور')
  })
})

describe('a field that arrives with the next step', () => {
  it('takes focus when it is mounted, which the autofocus attribute alone would not do', () => {
    const w = mount(TextField, {
      props: { label: 'Code', modelValue: '', autofocus: true },
      attachTo: document.body,
    })

    expect(document.activeElement).toBe(w.find('input').element)
    w.unmount()
  })

  it('takes nothing when not asked to', () => {
    const w = mount(TextField, {
      props: { label: 'Code', modelValue: '' },
      attachTo: document.body,
    })

    expect(document.activeElement).not.toBe(w.find('input').element)
    w.unmount()
  })
})
