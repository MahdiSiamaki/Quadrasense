import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import DateInput from '@/design-system/DateInput.vue'
import { i18n } from '@/i18n'

/*
  Both calendars have one keyboard and one value contract (ADR-033, W6).

  6 October 2026 is 14 Mehr 1405, a Tuesday.
*/

const DAY = '2026-10-06'

type Props = Partial<InstanceType<typeof DateInput>['$props']>

let mounted: VueWrapper[] = []

/** A field whose page keeps what it is told, as `v-model` does. */
function field(props: Props = {}, host: HTMLElement = document.body) {
  const w = mount(DateInput, {
    attachTo: host,
    global: { stubs: { teleport: true } },
    attrs: { class: 'w-40' },
    props: { modelValue: '', ...props, 'onUpdate:modelValue': (value: string) => w.setProps({ modelValue: value }) },
  })
  mounted.push(w)
  return w
}

const sent = (w: VueWrapper) => (w.emitted('update:modelValue') ?? []).map((args) => args[0])
const box = (w: VueWrapper) => w.find('input[type="text"]')
const shown = (w: VueWrapper) => (box(w).element as HTMLInputElement).value

/** Types into the field without leaving it. */
async function type(w: VueWrapper, text: string) {
  const input = box(w).element as HTMLInputElement
  input.value = text
  await box(w).trigger('input')
}

async function open(w: VueWrapper) {
  // Vue takes an event no newer than its listener for one it has already seen, and this clock stands still.
  vi.setSystemTime(Date.now() + 1000)
  await w.find('button[aria-haspopup="dialog"]').trigger('click')
  await nextTick()
  await nextTick()
}

const calendar = (w: VueWrapper) => w.find('[role="dialog"]')
const dayButton = (w: VueWrapper, iso: string) => w.find(`[data-day="${iso}"]`)
const focused = () => document.activeElement?.getAttribute('data-day')

async function press(w: VueWrapper, key: string, options: Record<string, unknown> = {}) {
  await w.find('[role="grid"]').trigger('keydown', { key, ...options })
  await nextTick()
  return focused()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 9, 10, 12) })
})

afterEach(() => {
  mounted.forEach((w) => w.unmount())
  mounted = []
  i18n.global.locale.value = 'en'
  vi.useRealTimers()
})

describe('a date field in English', () => {
  it('uses the shared field, with everything the page said of it', () => {
    const w = field({ modelValue: DAY, id: 'from', label: 'From', min: '2026-02-03', max: '2026-10-08', required: true })
    const input = w.find('input')
    expect(w.classes()).toContain('w-40')
    expect(w.get('[aria-haspopup="dialog"]').attributes('aria-expanded')).toBe('false')
    expect(input.attributes()).toMatchObject({
      type: 'text',
      id: 'from',
      'aria-label': 'From',
      min: '2026-02-03',
      max: '2026-10-08',
    })
    expect(input.attributes('required')).toBeDefined()
    expect((input.element as HTMLInputElement).value).toBe(DAY)
  })

  it('settles an English date on leaving and blocks an impossible or disallowed date', async () => {
    const w = field({ modelValue: DAY, min: DAY, max: '2026-10-12' })
    const input = box(w).element as HTMLInputElement
    await type(w, '2026-10-1')
    expect(sent(w)).toEqual([])
    await box(w).trigger('change')
    expect(input.checkValidity()).toBe(false)
    expect(input.validationMessage).toBe('The earliest day is Oct 6, 2026')
    await type(w, '2026-02-29')
    await box(w).trigger('change')
    expect(input.checkValidity()).toBe(false)
    expect(sent(w)).toEqual(['2026-10-01', ''])
    await type(w, '12 Oct 2026')
    await box(w).trigger('change')
    expect(shown(w)).toBe('2026-10-12')
    expect(input.checkValidity()).toBe(true)
  })

  it('tells the page what was picked, and that it was cleared', async () => {
    const w = field()
    await w.find('input').setValue(DAY)
    await w.find('input').setValue('')
    expect(sent(w)).toEqual([DAY, ''])
  })
})

describe('a date field in Persian', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fa'
  })

  it('shows the Jalali date, with the Gregorian one on hover', () => {
    const w = field({ modelValue: DAY, id: 'from', label: 'از' })
    expect(shown(w)).toBe('۱۴۰۵/۰۷/۱۴')
    expect(box(w).attributes('title')).toContain(DAY)
    expect(box(w).attributes()).toMatchObject({ id: 'from', 'aria-label': 'از' })
    expect(w.classes()).toContain('w-40')
  })

  it('says how a date is written where there is none, and has nothing to hover', () => {
    const w = field()
    expect(shown(w)).toBe('')
    expect(box(w).attributes('placeholder')).toBe('۱۴۰۵/۰۹/۲۲')
    expect(box(w).attributes('title')).toBeUndefined()
  })

  it('keeps the order of what is typed: left to right, at the side the page starts', () => {
    const w = field()
    expect(box(w).attributes('dir')).toBe('ltr')
    expect(box(w).classes()).toContain('text-end')
  })

  it.each(['۱۴۰۵/۰۷/۱۴', '1405/07/14', '1405-7-14', '14050714', '2026-10-06'])('takes %s as it is typed', async (text) => {
    const w = field()
    await type(w, text)
    expect(sent(w)).toEqual([DAY])
    await box(w).trigger('change')
    expect(shown(w)).toBe('۱۴۰۵/۰۷/۱۴')
    expect(sent(w)).toEqual([DAY])
  })

  it('does not tell the page of a date half typed, and settles it when the field is left', async () => {
    const w = field({ modelValue: DAY })
    for (const text of ['۱۴۰۵/۰۷/۱', '۱۴۰۵/۰۷/', '۱۴۰۵/۰', '۱۴۰۵/۰۷/۲']) await type(w, text)
    expect(sent(w)).toEqual([])
    await box(w).trigger('change')
    expect(sent(w)).toEqual(['2026-09-24'])
    expect(shown(w)).toBe('۱۴۰۵/۰۷/۰۲')
  })

  it('tells the page it was emptied', async () => {
    const w = field({ modelValue: DAY })
    await type(w, '')
    await box(w).trigger('change')
    expect(sent(w)).toEqual([''])
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })

  it('counts what is not a date as none, says so, and keeps its form from being sent', async () => {
    const w = field({ modelValue: DAY })
    await type(w, '۱۴۰۵/۱۳/۰۱')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    await box(w).trigger('change')
    expect(sent(w)).toEqual([''])
    expect(shown(w)).toBe('۱۴۰۵/۱۳/۰۱')

    const alert = w.find('[role="alert"]')
    expect(alert.text()).toBe('سال، ماه و روز را بنویسید: \u2068۱۴۰۵/۰۷/۱۸\u2069')
    expect(box(w).attributes('aria-invalid')).toBe('true')
    expect(box(w).attributes('aria-describedby')).toBe(alert.attributes('id'))
    // A form that has a line of its own under the field keeps it quiet meanwhile (ConfigForm).
    expect(w.attributes('data-problem')).toBe('')
    // As wide as the field, so it cannot run off the window beside it.
    expect(alert.classes()).toEqual(expect.arrayContaining(['absolute', '-inset-x-px']))
    const input = box(w).element as HTMLInputElement
    expect(input.validationMessage).toBe(alert.text())
    expect(input.checkValidity()).toBe(false)

    await type(w, '۱۴۰۵/۱۲/۰۱')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.attributes('data-problem')).toBeUndefined()
    expect(box(w).attributes('aria-invalid')).toBeUndefined()
    expect(input.checkValidity()).toBe(true)
  })

  it('says a day is outside those allowed, and keeps its form from being sent', async () => {
    const w = field({ min: '2026-09-23', max: DAY })
    const input = box(w).element as HTMLInputElement

    await type(w, '۱۴۰۵/۰۷/۱۵')
    await box(w).trigger('change')
    expect(w.find('[role="alert"]').text()).toBe('آخرین روز مجاز \u2068۱۴ مهر ۱۴۰۵\u2069 است')
    expect(input.checkValidity()).toBe(false)

    await type(w, '۱۴۰۵/۰۶/۳۱')
    await box(w).trigger('change')
    expect(w.find('[role="alert"]').text()).toBe('اولین روز مجاز \u2068۱ مهر ۱۴۰۵\u2069 است')

    await type(w, '۱۴۰۵/۰۷/۰۱')
    await box(w).trigger('change')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(input.checkValidity()).toBe(true)
  })

  it('follows the page when it sets another date, or clears it', async () => {
    const w = field({ modelValue: DAY })
    await w.setProps({ modelValue: '2026-03-21' })
    expect(shown(w)).toBe('۱۴۰۵/۰۱/۰۱')
    await w.setProps({ modelValue: '' })
    expect(shown(w)).toBe('')
  })

  it('shows nothing for a value that is no date', () => {
    expect(shown(field({ modelValue: 'yesterday' }))).toBe('')
  })

  it('switches to Gregorian when the page turns to English, with the same date', async () => {
    const w = field()
    await type(w, '۱۴۰۵/۰۷/۱۴')
    i18n.global.locale.value = 'en'
    await nextTick()
    expect(w.find('input').attributes('type')).toBe('text')
    expect((w.find('input').element as HTMLInputElement).value).toBe(DAY)
  })
})

describe('the calendar of a date field', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'fa'
  })

  it('opens on the month of the date, its day in focus', async () => {
    const w = field({ modelValue: DAY })
    expect(calendar(w).exists()).toBe(false)
    await open(w)
    expect(w.find('button[aria-haspopup="dialog"]').attributes('aria-expanded')).toBe('true')
    expect(w.find('button[aria-haspopup="dialog"]').attributes('aria-controls')).toBe(calendar(w).attributes('id'))
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('مهر ۱۴۰۵')
    expect(w.findAll('thead th').map((th) => th.text())).toEqual(['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'])
    expect(w.findAll('[data-day]')).toHaveLength(30)
    expect(focused()).toBe(DAY)
    // 1 Mehr 1405 is a Wednesday, the fifth column.
    expect(w.findAll('tbody tr')[0]!.findAll('td').map((td) => td.text())).toEqual(['', '', '', '', '۱', '۲', '۳'])
  })

  it('opens on today where there is no date', async () => {
    const w = field()
    await box(w).trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    await nextTick()
    expect(focused()).toBe('2026-10-10')
    expect(dayButton(w, '2026-10-10').attributes('aria-current')).toBe('date')
    expect(w.findAll('[aria-selected="true"]')).toHaveLength(0)
  })

  it('names each day in full, with the Gregorian date on hover', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    expect(dayButton(w, DAY).attributes('aria-label')).toBe('سه‌شنبه ۱۴ مهر ۱۴۰۵')
    expect(dayButton(w, DAY).attributes('title')).toBe(`میلادی: \u2068${DAY}\u2069`)
    expect(dayButton(w, DAY).element.closest('td')!.getAttribute('aria-selected')).toBe('true')
  })

  it('gives the page the day picked, closes, and returns to its button', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    await dayButton(w, '2026-10-01').trigger('click')
    expect(sent(w)).toEqual(['2026-10-01'])
    expect(shown(w)).toBe('۱۴۰۵/۰۷/۰۹')
    expect(calendar(w).exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('button[aria-haspopup="dialog"]').element)
  })

  it('moves by the keyboard the way the eye does: the next day is on the left', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    expect(await press(w, 'ArrowLeft')).toBe('2026-10-07')
    expect(await press(w, 'ArrowRight')).toBe(DAY)
    expect(await press(w, 'ArrowDown')).toBe('2026-10-13')
    expect(await press(w, 'ArrowUp')).toBe(DAY)
    // The week of 14 Mehr: Saturday the 11th to Friday the 17th.
    expect(await press(w, 'Home')).toBe('2026-10-03')
    expect(await press(w, 'End')).toBe('2026-10-09')
    // A month on is 17 Aban, a year on 17 Mehr 1406.
    expect(await press(w, 'PageDown')).toBe('2026-11-08')
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('آبان ۱۴۰۵')
    expect(await press(w, 'PageUp')).toBe('2026-10-09')
    expect(await press(w, 'PageDown', { shiftKey: true })).toBe('2027-10-09')
    expect(await press(w, 'PageUp', { shiftKey: true })).toBe('2026-10-09')
    // The browser's own Back.
    expect(await press(w, 'ArrowLeft', { altKey: true })).toBe('2026-10-09')
  })

  it('has one day in the Tab order', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    await press(w, 'ArrowLeft')
    expect(w.findAll('[data-day][tabindex="0"]').map((day) => day.attributes('data-day'))).toEqual(['2026-10-07'])
  })

  it('goes to another month and another year', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    const choose = () => w.findAll('button')[2]!.trigger('click')
    expect(w.get('table').attributes('aria-label')).toBe('مهر ۱۴۰۵')

    await w.find('button[aria-label="ماه قبل"]').trigger('click')
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('شهریور ۱۴۰۵')
    await w.find('button[aria-label="ماه بعد"]').trigger('click')
    await w.find('button[aria-label="ماه بعد"]').trigger('click')
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('آبان ۱۴۰۵')
    await choose()
    expect(w.get('[data-month="8"]').attributes('aria-current')).toBe('true')
    await w.get('[data-month="1"]').trigger('click')
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('فروردین ۱۴۰۵')
    await choose()
    await choose()
    expect(w.get('[data-year="1405"]').text()).toBe('۱۴۰۵')
    await w.get('button[aria-label="قبل‌تر"]').trigger('click')
    await w.get('[data-year="1404"]').trigger('click')
    await w.get('[data-month="1"]').trigger('click')
    expect(w.find('[role="grid"]').attributes('aria-label')).toBe('فروردین ۱۴۰۴')
    expect(w.find('[aria-live="polite"]').text()).toBe('فروردین ۱۴۰۴')
    expect(sent(w)).toEqual([])
  })

  it('offers only the days allowed', async () => {
    const w = field({ modelValue: DAY, min: '2026-10-01', max: '2026-10-08' })
    await open(w)
    const disabled = (iso: string) => (dayButton(w, iso).element as HTMLButtonElement).disabled
    expect([disabled('2026-09-30'), disabled('2026-10-01'), disabled('2026-10-08'), disabled('2026-10-09')]).toEqual([true, false, false, true])
    expect(w.find('button[aria-label="ماه قبل"]').attributes('disabled')).toBeDefined()
    expect(w.find('button[aria-label="ماه بعد"]').attributes('disabled')).toBeDefined()
    // Today, the 10th, is not one of them, and the keyboard stops at the last.
    expect(w.findAll('button').find((button) => button.text() === 'امروز')!.attributes('disabled')).toBeDefined()
    expect(await press(w, 'ArrowDown')).toBe('2026-10-08')
    expect(await press(w, 'PageUp')).toBe('2026-10-01')
    await w.findAll('button')[2]!.trigger('click')
    expect(w.findAll('[data-month]:not([disabled])').map(m => m.text())).toEqual(['مهر'])
    await w.findAll('button')[2]!.trigger('click')
    expect(w.findAll('[data-year]:not([disabled])').map(y => y.text())).toEqual(['۱۴۰۵'])
  })

  it('offers only the years with a day allowed, though today is in another', async () => {
    // 12 Ordibehesht 1403 to 10 Esfand 1404; today is in 1405.
    const w = field({ modelValue: '2026-02-01', min: '2024-05-01', max: '2026-03-01' })
    await open(w)
    await w.findAll('button')[2]!.trigger('click')
    await w.findAll('button')[2]!.trigger('click')
    expect(w.findAll('[data-year]:not([disabled])').map(y => y.text())).toEqual(['۱۴۰۳', '۱۴۰۴'])
  })

  it('opens on the nearest day allowed', async () => {
    const w = field({ max: '2026-10-08' })
    await open(w)
    expect(focused()).toBe('2026-10-08')
  })

  it('picks today, and clears', async () => {
    const w = field({ modelValue: DAY })
    const button = (text: string) => w.findAll('button').find((b) => b.text() === text)!
    await open(w)
    await button('امروز').trigger('click')
    await open(w)
    await button('پاک کردن').trigger('click')
    expect(sent(w)).toEqual(['2026-10-10', ''])
    await open(w)
    expect(button('پاک کردن').attributes('disabled')).toBeDefined()
  })

  it('has nothing to clear where a date must be given', async () => {
    const w = field({ modelValue: DAY, required: true })
    await open(w)
    expect(w.findAll('button').some((b) => b.text() === 'پاک کردن')).toBe(false)
  })

  it('closes on Escape, and nothing around it hears of it', async () => {
    const around = document.createElement('div')
    document.body.append(around)
    const heard = vi.fn()
    around.addEventListener('keydown', heard)
    const w = field({ modelValue: DAY }, around)
    await open(w)

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    dayButton(w, DAY).element.dispatchEvent(escape)
    await nextTick()
    expect(calendar(w).exists()).toBe(false)
    // Uncancelled, the browser would go on to close the dialog the field is in.
    expect(escape.defaultPrevented).toBe(true)
    expect(heard).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(w.find('button[aria-haspopup="dialog"]').element)

    // Closed, the key is whoever's it was.
    await w.find('button[aria-haspopup="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(heard).toHaveBeenCalledTimes(1)
    around.remove()
  })

  it('closes when the pointer or the keyboard goes elsewhere', async () => {
    const elsewhere = document.createElement('button')
    document.body.append(elsewhere)
    const w = field({ modelValue: DAY })

    await open(w)
    elsewhere.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(calendar(w).exists()).toBe(false)

    await open(w)
    dayButton(w, DAY).element.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: elsewhere }))
    await nextTick()
    expect(calendar(w).exists()).toBe(false)

    await open(w)
    dayButton(w, DAY).element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(calendar(w).exists()).toBe(true)
    elsewhere.remove()
  })

  it('is not open again when the page has been to English and back', async () => {
    const w = field({ modelValue: DAY })
    await open(w)
    i18n.global.locale.value = 'en'
    await nextTick()
    i18n.global.locale.value = 'fa'
    await nextTick()
    expect(box(w).exists()).toBe(true)
    expect(calendar(w).exists()).toBe(false)
  })

  describe('where it stands', () => {
    /** A calendar 242 by 281 in a window 1000 by 800, and its field 120 by 26. */
    async function standing(top: number, right = 420) {
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(242)
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(281)
      vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000)
      vi.stubGlobal('innerHeight', 800)
      const w = field({ modelValue: DAY })
      const moveTo = (y: number) =>
        vi.spyOn(w.element, 'getBoundingClientRect').mockReturnValue({ top: y, bottom: y + 26, left: right - 120, right } as DOMRect)
      moveTo(top)
      await open(w)
      const place = () => {
        const { insetInlineStart, insetBlockStart: y, visibility } = (calendar(w).element as HTMLElement).style
        return { left: (1000 - 242 - parseFloat(insetInlineStart)) + 'px', top: y, visibility }
      }
      return { w, moveTo, place }
    }

    afterEach(() => {
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    })

    it('is against the window, clear of any box that would cut it off, under the field with its right edge on the field\'s', async () => {
      const { w, place } = await standing(100)
      expect(calendar(w).classes()).toContain('fixed')
      expect(place()).toEqual({ left: '178px', top: '130px', visibility: '' })
    })

    it('is above the field where there is no room under it', async () => {
      const { place } = await standing(700)
      expect(place().top).toBe('415px')
    })

    it('is wholly in the window, over the field if there is room on neither side of it', async () => {
      vi.stubGlobal('innerHeight', 400)
      const { w, place, moveTo } = await standing(100, 150)
      expect(place().left).toBe('8px')
      vi.stubGlobal('innerHeight', 400)
      moveTo(190)
      window.dispatchEvent(new Event('resize'))
      await nextTick()
      expect(calendar(w).exists()).toBe(true)
      expect(place().top).toBe('111px')
    })

    it('follows its field as the page moves, and closes when the field has left the window', async () => {
      const { w, place, moveTo } = await standing(100)
      moveTo(60)
      window.dispatchEvent(new Event('scroll'))
      await nextTick()
      expect(place().top).toBe('90px')
      moveTo(-40)
      window.dispatchEvent(new Event('scroll'))
      await nextTick()
      expect(calendar(w).exists()).toBe(false)
    })
  })

  it('does nothing while the field is disabled', async () => {
    const w = field({ modelValue: DAY, disabled: true })
    expect(box(w).attributes('disabled')).toBeDefined()
    expect(w.find('button[aria-haspopup="dialog"]').attributes('disabled')).toBeDefined()
  })
})

describe('every date that is typed or picked', () => {
  const sources = import.meta.glob('/src/**/*.vue', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  const OWN = /type="date"|type="datetime-local"|'[dD]ate'\s*\?\s*'date'/

  it('is a DateInput, or a Persian page would ask for a Gregorian date', () => {
    const found = Object.entries(sources).filter(([file, source]) => OWN.test(source) && file !== '/src/design-system/DateField.vue')
    expect(found.map(([file]) => file)).toEqual([])
  })

  it('recognises what it is looking for', () => {
    expect(OWN.test('<input v-model="from" type="date" />')).toBe(true)
    expect(OWN.test("const inputType = (kind) => (kind === 'date' ? 'date' : 'text')")).toBe(true)
    expect(OWN.test('<DateInput v-model="from" />')).toBe(false)
  })
})
