import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import ChangePasswordForm from '@/features/auth/ChangePasswordForm.vue'
import RecoverPage from '@/features/auth/RecoverPage.vue'
import TwoStepSetup from '@/features/auth/TwoStepSetup.vue'
import { fakeApi, mountPage, OPTIONS, settle, type Reply } from './harness'

/*
  Where the keyboard is after a refusal. A form's fields are off while its request runs, and a browser takes the focus
  from a field that is turned off: the next key went nowhere on three of these forms, until 2026-12-03.

  happy-dom leaves the focus in a field that is off, and lets one take it, so both are put right here. The same states
  were looked at in a real browser.
*/

const OPTIONS_PATH = '/api/v1/auth/options'
const START = '/api/v1/auth/recovery/start'
const COMPLETE = '/api/v1/auth/recovery/complete'
const CAPTCHA = '/api/v1/auth/captcha'
const BEGIN = '/api/v1/auth/me/two-step/setup'
const CONFIRM = '/api/v1/auth/me/two-step/confirm'
const PASSWORD = '/api/v1/auth/me/password'

const PICTURE = {
  status: 200,
  body: { id: 'c1', image: 'data:image/png;base64,c1', expiresAt: '2030-01-01T00:00:00Z', alphabet: 'بتج۲۳' },
}
const SETUP = { status: 200, body: { secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/Quadrasense:a.person?secret=JBSWY3DPEHPK3PXP' } }
const LIMITED: Reply = { status: 429 }
const UNREACHABLE: Reply = { status: 0 }
const refused = (...fields: string[]): Reply => ({
  status: 400,
  body: { title: 'x', status: 400, errors: Object.fromEntries(fields.map((field) => [field, ['Refused.']])) },
})

const isOff = (element: Element) => element.hasAttribute('disabled') || element.closest('fieldset[disabled]') !== null

beforeEach(() => {
  const focus = HTMLElement.prototype.focus
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
    if (!isOff(this)) focus.call(this)
  })
  const setAttribute = Element.prototype.setAttribute
  vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (this: Element, name, value) {
    setAttribute.call(this, name, value)
    // To the page: its own blur() does nothing to a field that is off.
    if (name === 'disabled' && document.activeElement && isOff(document.activeElement)) focus.call(document.body)
  })
})

enableAutoUnmount(afterEach)

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

/** Which field the keyboard is in, by its label. */
function at(): string {
  const active = document.activeElement
  const label = active?.id ? document.querySelector(`label[for="${active.id}"]`) : null
  return label?.textContent?.replace('*', '').trim() ?? active?.tagName.toLowerCase() ?? 'nowhere'
}

async function type(w: VueWrapper, label: string, value: string) {
  const field = w.findAll('label').find((l) => l.text().replace('*', '').trim() === label)!
  const input = w.find<HTMLInputElement>(`[id="${field.attributes('for')}"]`)
  input.element.focus()
  await input.setValue(value)
}

async function send(w: VueWrapper) {
  await w.find('form').trigger('submit')
  await settle()
}

async function recover(replies: Record<string, Reply | Reply[]>) {
  fakeApi({ [OPTIONS_PATH]: { status: 200, body: OPTIONS }, [CAPTCHA]: PICTURE, ...replies })
  const { wrapper } = await mountPage(RecoverPage, '/recover')
  await type(wrapper, 'Username, email or phone', 'a.person')
  await send(wrapper)
  return wrapper
}

async function newPassword(w: VueWrapper) {
  await type(w, 'Code', '123456')
  await type(w, 'New password', 'a few unrelated words')
  await type(w, 'Repeat the new password', 'a few unrelated words')
  await send(w)
}

describe('the stand-in for a browser', () => {
  it('takes the focus from a field that is turned off, and lets none that is off take it', () => {
    const field = document.createElement('input')
    const group = document.createElement('fieldset')
    const inGroup = document.createElement('input')
    group.append(inGroup)
    document.body.append(field, group)

    field.focus()
    expect(document.activeElement).toBe(field)
    field.disabled = true
    expect(document.activeElement).toBe(document.body)
    field.focus()
    expect(document.activeElement).toBe(document.body)

    inGroup.focus()
    expect(document.activeElement).toBe(inGroup)
    group.disabled = true
    expect(document.activeElement).toBe(document.body)
    inGroup.focus()
    expect(document.activeElement).toBe(document.body)
  })
})

describe('asking for a code', () => {
  it('goes back to who it is for, when the limiter refuses', async () => {
    await recover({ [START]: LIMITED })

    expect(at()).toBe('Username, email or phone')
  })

  it('goes to the captcha, when that is what is missing', async () => {
    await recover({ [START]: refused('captcha') })

    expect(at()).toBe('Type the characters in the picture, right to left')
  })

  it('goes back to the captcha, emptied for another picture, when what was typed was wrong', async () => {
    const wrapper = await recover({ [START]: refused('captcha') })
    await type(wrapper, 'Type the characters in the picture, right to left', 'بتج')

    await send(wrapper)

    expect(at()).toBe('Type the characters in the picture, right to left')
    expect((document.activeElement as HTMLInputElement).value).toBe('')
  })

  it('is in the code, when one has been sent', async () => {
    await recover({ [START]: { status: 202 } })

    expect(at()).toBe('Code')
  })
})

describe('asking for another code', () => {
  async function again(second: Reply) {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const wrapper = await recover({ [START]: [{ status: 202 }, second] })
    vi.advanceTimersByTime(60_000)
    await settle()

    const button = wrapper.findAll('button').find((b) => b.text() === 'Send another code')!
    button.element.focus()
    await button.trigger('click')
    await settle()
    return wrapper
  }

  it('goes to the code, when another has been sent', async () => {
    const wrapper = await again({ status: 202 })

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(at()).toBe('Code')
  })

  it('says why, when it could not be', async () => {
    const wrapper = await again(LIMITED)

    expect(wrapper.find('[role="alert"]').text()).toContain('Too many attempts')
    expect(at()).toBe('Code')
  })

  it('says so when there is no answer at all', async () => {
    const wrapper = await again(UNREACHABLE)

    expect(wrapper.find('[role="alert"]').text()).toContain('Could not reach the server')
  })

  it('asks for the captcha in the code step too', async () => {
    const wrapper = await again(refused('captcha'))

    expect(wrapper.find('fieldset').exists()).toBe(true)
    expect(wrapper.find('[role="alert"]').text()).toBe('Type the characters in the picture.')
  })

  it('says no more about it once the code itself is sent', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const wrapper = await recover({ [START]: [{ status: 202 }, LIMITED], [COMPLETE]: refused('code') })
    vi.advanceTimersByTime(60_000)
    await settle()
    await wrapper.findAll('button').find((b) => b.text() === 'Send another code')!.trigger('click')
    await settle()

    await newPassword(wrapper)

    expect(wrapper.findAll('[role="alert"]').map((a) => a.text())).toEqual([
      'That code is not right, or it has expired. Ask for a new one.',
    ])
  })
})

describe('setting the new password', () => {
  it.each<[string, Reply, string]>([
    ['a wrong code', refused('code'), 'Code'],
    ['a wrong code, and a captcha asked for', refused('code', 'captcha'), 'Code'],
    ['a password it will not have', refused('newPassword'), 'New password'],
    ['a captcha asked for', refused('captcha'), 'Type the characters in the picture, right to left'],
    ['the limiter', LIMITED, 'Code'],
    ['no answer at all', UNREACHABLE, 'Code'],
  ])('goes back to what is wrong: %s', async (_why, reply, field) => {
    const wrapper = await recover({ [START]: { status: 202 }, [COMPLETE]: reply })

    await newPassword(wrapper)

    expect(at()).toBe(field)
  })
})

describe('setting up an authenticator', () => {
  async function setUp(begin: Reply, confirm: Reply = { status: 200, body: { codes: ['A'] } }) {
    fakeApi({ [OPTIONS_PATH]: { status: 200, body: OPTIONS }, [BEGIN]: begin, [CONFIRM]: confirm })
    const { wrapper } = await mountPage(TwoStepSetup)
    await type(wrapper, 'Your password', 'a-password')
    await send(wrapper)
    return wrapper
  }

  it.each<[string, Reply]>([
    ['a wrong one', refused('currentPassword')],
    ['the limiter', LIMITED],
    ['no answer at all', UNREACHABLE],
  ])('goes back to the password: %s', async (_why, reply) => {
    await setUp(reply)

    expect(at()).toBe('Your password')
  })

  it.each<[string, Reply]>([
    ['a wrong one', refused('code')],
    ['the limiter', LIMITED],
    ['no answer at all', UNREACHABLE],
  ])('goes back to the code: %s', async (_why, reply) => {
    const wrapper = await setUp(SETUP, reply)
    await type(wrapper, 'Then enter the code it shows', '123456')

    await send(wrapper)

    expect(at()).toBe('Then enter the code it shows')
  })
})

describe('changing your own password', () => {
  it.each<[string, Reply, string]>([
    ['the old one is wrong', refused('currentPassword'), 'Current password'],
    ['the new one is refused', refused('newPassword'), 'New password'],
    ['both are', refused('currentPassword', 'newPassword'), 'Current password'],
    ['no answer at all', UNREACHABLE, 'Current password'],
  ])('goes back to what is wrong: %s', async (_why, reply, field) => {
    fakeApi({ [PASSWORD]: reply })
    const { wrapper } = await mountPage(ChangePasswordForm)
    await type(wrapper, 'Current password', 'the-old-one')
    await type(wrapper, 'New password', 'a few unrelated words')
    await type(wrapper, 'Confirm new password', 'a few unrelated words')

    await send(wrapper)

    expect(at()).toBe(field)
  })
})
