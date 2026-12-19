import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SegmentedControl from '@/design-system/SegmentedControl.vue'

/*
  The options the account menu added (ADR-034): `block`, for a column of choices that share their
  container's width; `tall`, for a finger; and a label's own language - "فارسی" on an English page is
  Persian, and a screen reader should say it so.
*/

const languages = [
  { value: 'en', label: 'English', lang: 'en' },
  { value: 'fa', label: 'فارسی', lang: 'fa' },
]

describe('the segmented control', () => {
  it('sits inline at its own width unless asked to fill its container', () => {
    const inline = mount(SegmentedControl, { props: { modelValue: 'en', options: languages, label: 'Language' } })
    expect(inline.find('[role="radiogroup"]').classes()).toContain('inline-flex')
    expect(inline.findAll('button').some((b) => b.classes().includes('flex-1'))).toBe(false)

    const block = mount(SegmentedControl, {
      props: { modelValue: 'en', options: languages, label: 'Language', block: true },
    })
    expect(block.find('[role="radiogroup"]').classes()).toEqual(expect.arrayContaining(['flex', 'w-full']))
    expect(block.findAll('button').every((b) => b.classes().includes('flex-1'))).toBe(true)
  })

  it('is tall enough for a finger only where it is asked to be', () => {
    const options = { modelValue: 'en', options: languages, label: 'Language' }
    const tall = mount(SegmentedControl, { props: { ...options, tall: true } })
    expect(tall.findAll('button').every((b) => b.classes().includes('h-9'))).toBe(true)

    const pointer = mount(SegmentedControl, { props: options })
    expect(pointer.findAll('button').some((b) => b.classes().includes('h-9'))).toBe(false)
  })

  it('follows the eye with the left and right arrows: on a right-to-left page the next option is on the left', async () => {
    const options = ['one', 'two', 'three'].map((value) => ({ value, label: value }))
    async function chosenBy(key: string, dir: 'ltr' | 'rtl') {
      const page = document.createElement('div')
      page.dir = dir
      document.body.append(page)
      const w = mount(SegmentedControl, { props: { modelValue: 'two', options, label: 'Pick' }, attachTo: page })
      await w.findAll('button')[1]!.trigger('keydown', { key })
      const chosen = w.emitted('update:modelValue')?.[0]?.[0]
      w.unmount()
      page.remove()
      return chosen
    }

    expect([await chosenBy('ArrowRight', 'ltr'), await chosenBy('ArrowLeft', 'ltr')]).toEqual(['three', 'one'])
    expect([await chosenBy('ArrowRight', 'rtl'), await chosenBy('ArrowLeft', 'rtl')]).toEqual(['one', 'three'])
    // Down and up have no side: next and previous in both.
    expect([await chosenBy('ArrowDown', 'rtl'), await chosenBy('ArrowUp', 'rtl')]).toEqual(['three', 'one'])
    expect([await chosenBy('Home', 'rtl'), await chosenBy('End', 'rtl')]).toEqual(['one', 'three'])
  })

  it('marks a label written in another language as that language, and leaves the rest alone', () => {
    const w = mount(SegmentedControl, { props: { modelValue: 'en', options: languages, label: 'Language' } })
    expect(w.findAll('button').map((b) => b.attributes('lang'))).toEqual(['en', 'fa'])

    const plain = mount(SegmentedControl, {
      props: { modelValue: 'a', options: [{ value: 'a', label: 'A' }], label: 'Plain' },
    })
    expect(plain.find('button').attributes('lang')).toBeUndefined()
  })

  it('gives a screen reader why an option cannot be chosen, and leaves no note only a pointer finds (R26)', () => {
    const w = mount(SegmentedControl, {
      props: {
        modelValue: 'risk',
        options: [
          { value: 'risk', label: 'Risk' },
          { value: 'quality', label: 'Data quality', disabled: 'An all-time count has no raw count.' },
        ],
        label: 'Show',
      },
    })
    const [risk, quality] = w.findAll('button')
    expect(quality!.attributes('aria-disabled')).toBe('true')
    expect(quality!.attributes('aria-description')).toBe('An all-time count has no raw count.')
    expect(risk!.attributes('aria-description')).toBeUndefined()
    expect(w.find('[title]').exists()).toBe(false)
  })
})
