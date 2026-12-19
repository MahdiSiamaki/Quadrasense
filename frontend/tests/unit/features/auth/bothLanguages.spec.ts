import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { notifyManager } from '@tanstack/vue-query'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { LoginFailure } from '@/api/auth'
import HelpTip from '@/design-system/HelpTip.vue'
import AuthShell from '@/features/auth/AuthShell.vue'
import ForcedPasswordChangePage from '@/features/auth/ForcedPasswordChangePage.vue'
import ForcedTwoStepPage from '@/features/auth/ForcedTwoStepPage.vue'
import LoginPage from '@/features/auth/LoginPage.vue'
import NoAccessPage from '@/features/auth/NoAccessPage.vue'
import RecoverPage from '@/features/auth/RecoverPage.vue'
import RecoveryCodesList from '@/features/auth/RecoveryCodesList.vue'
import { failureWords } from '@/features/auth/failureWords'
import { i18n } from '@/i18n'
import { useAppearance } from '@/lib/appearance'
import { fakeApi, mountPage, OPTIONS, USER, type Reply } from './harness'

/*
  Every state of the pages before sign-in, and of the page for someone without access, in both languages
  (docs/architecture/22-internationalization.md, step 2). The English is what it was before they were
  translated. On a Persian page only names and codes are in Latin letters.
*/

const API = '/api/v1/auth/'
const OPTIONS_PATH = `${API}options`
const ME = {
  ...USER,
  displayName: 'A Person',
  roles: ['Administrator', 'Analyst'],
  permissions: ['dashboard.view', 'device.view', 'risk.view'],
}
const PICTURE: Reply = {
  status: 200,
  body: { id: 'c1', image: 'data:image/png;base64,AAAA', expiresAt: '2030-01-01T00:00:00Z', alphabet: 'بتج۲۳' },
}
const SETUP: Reply = {
  status: 200,
  body: { secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP' },
}
const NO_NETWORK: Reply = { status: 0 }
const LIMITER: Reply = { status: 429 }
const GOOD_PASSWORD = 'a few unrelated words'

/** A refused sign-in. The server's own sentence is one no page may show: each reason has the page's words. */
const refusal = (status: string, more: Partial<LoginFailure> = {}): Reply => ({
  status: 401,
  body: { status, message: 'as the server says it', lockedUntil: null, captchaRequired: false, ...more },
})

/** A field the server would not take, in a sentence of its own. */
const invalid = (...fields: string[]): Reply => ({
  status: 400,
  body: {
    title: 'One or more validation errors occurred.',
    errors: Object.fromEntries(fields.map((f) => [f, ['as the server says it']])),
  },
})

// A page left mounted would draw itself again at every change of language after it.
enableAutoUnmount(afterEach)

/*
  Answers reach a page at once rather than on a timer, which on Windows is 15 ms late: these 146 cases wait
  some four hundred times, and took 26 seconds.
*/
notifyManager.setScheduler(queueMicrotask)

async function settle() {
  for (let i = 0; i < 8; i++) await flushPromises()
}

beforeEach(() => {
  i18n.global.locale.value = 'en'
})

afterEach(() => {
  i18n.global.locale.value = 'en'
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

type Page = VueWrapper

/** As read: the isolates a browser does not show taken out, and runs of space made one. */
const read = (text: string | null | undefined) =>
  (text ?? '').replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()

const SPOKEN = ['aria-label', 'title', 'placeholder', 'alt']

/** All a person is told, in order: each line of text and, after a "·", what is only heard or shown on hover. */
function said(root: Element): string[] {
  const lines: string[] = []
  const visit = (element: Element, within: boolean) => {
    for (const name of SPOKEN) {
      const value = element.getAttribute(name)
      if (value) lines.push(`· ${read(value)}`)
    }
    const line = !within && [...element.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && read(n.textContent))
    if (line) lines.push(read(element.textContent))
    for (const child of element.children) visit(child, within || line)
  }
  visit(root, false)
  return lines
}

/** What is the page's own: without the brand's panel beside it, or the other language's name above it. */
const form = (w: Page): Element => w.find('main > section > :last-child').exists() ? w.find('main > section > :last-child').element : w.element

const alerts = (w: Page) => w.findAll('[role="alert"]').map((a) => read(a.text()))

/** Latin letters on a Persian page that are neither a name nor a code. */
function english(lines: string[]): string {
  return lines
    .join('\n')
    .replace(/Quadrasense|QR|A Person|Administrator|Analyst|[a-z]+(\.[a-z]+)+|(([A-Z0-9]{4}-){3}|JBSWY3DPEHPK)[A-Z0-9]{4}/g, '')
    .replace(/[^A-Za-z]/g, '')
}

/** Runs a case once in each language, with the words expected in it. */
function inBoth<T>(name: string, words: { en: T; fa: T }, run: (expected: T) => Promise<void>) {
  it(`${name}: English`, () => run(words.en))
  it(`${name}: Persian`, async () => {
    i18n.global.locale.value = 'fa'
    await run(words.fa)
  })
}

/** A whole page, line by line. */
function says(name: string, open: () => Promise<Element>, words: { en: string[]; fa: string[] }) {
  inBoth(name, words, async (expected) => {
    const lines = said(await open())
    expect(lines).toEqual(expected)
    if (i18n.global.locale.value === 'fa') expect(english(lines)).toBe('')
  })
}

/** What a page says has gone wrong. */
function warns(name: string, open: () => Promise<Page>, en: string | string[], fa: string | string[]) {
  inBoth(name, { en: [en].flat(), fa: [fa].flat() }, async (expected) => {
    expect(alerts(await open())).toEqual(expected)
  })
}

async function submit(w: Page) {
  await w.find('form').trigger('submit')
  await settle()
}

// ---------------------------------------------------------------------- the sign-in page

async function signInPage(login: Reply | Reply[] = NO_NETWORK, options: object = {}) {
  fakeApi({
    [OPTIONS_PATH]: { status: 200, body: { ...OPTIONS, ...options } },
    [`${API}login`]: login,
    [`${API}captcha`]: PICTURE,
  })
  const { wrapper } = await mountPage(LoginPage)
  await settle()
  return wrapper
}

async function signIn(w: Page) {
  await w.find('input[autocomplete="username"]').setValue('a.person')
  await w.find('input[autocomplete="current-password"]').setValue('a-password')
  await submit(w)
  return w
}

const refused = async (login: Reply, options: object = {}) => signIn(await signInPage(login, options))

describe('the sign-in page', () => {
  says('where a code can be sent', async () => form(await signInPage()), {
    en: [
      'Welcome back',
      'Sign in to Quadrasense Primary Inventory.',
      'Username*',
      'Password*',
      '· Show password',
      'Remember me for 7 days',
      '· Help: Remember me for 7 days',
      'Forgot password?',
      'Sign in',
      'Need an account? Contact your administrator.',
    ],
    fa: [
      'خوش آمدید',
      'وارد موجودی مرجع Quadrasense شوید.',
      'نام کاربری*',
      'رمز عبور*',
      '· نمایش رمز عبور',
      'تا ۷ روز مرا به خاطر بسپار',
      '· راهنما: تا ۷ روز مرا به خاطر بسپار',
      'رمز عبور را فراموش کرده‌اید؟',
      'ورود',
      'حساب ندارید؟ با مدیر سامانه تماس بگیرید.',
    ],
  })

  says(
    'where none can, and nobody is remembered',
    async () => form(await signInPage(NO_NETWORK, { recoverByEmail: false, recoverBySms: false, rememberDays: 0 })),
    {
      en: [
        'Welcome back',
        'Sign in to Quadrasense Primary Inventory.',
        'Username*',
        'Password*',
        '· Show password',
        'Sign in',
        'Contact your administrator for access, or to reset a password.',
      ],
      fa: [
        'خوش آمدید',
        'وارد موجودی مرجع Quadrasense شوید.',
        'نام کاربری*',
        'رمز عبور*',
        '· نمایش رمز عبور',
        'ورود',
        'برای دریافت دسترسی یا بازنشانی رمز عبور با مدیر سامانه تماس بگیرید.',
      ],
    },
  )

  // Since W9b (R26) the meaning of remembering is behind the ? beside it, not a note under the pointer.
  inBoth(
    'says what remembering means behind its help',
    { en: 'Stay signed in on this browser for 7 days', fa: 'تا ۷ روز در این مرورگر نیازی به ورود دوباره نیست' },
    async (words) => {
      const page = await signInPage()
      await page.getComponent(HelpTip).get('button').trigger('click')
      await nextTick()
      expect(read(document.body.textContent)).toContain(words)
    },
  )

  inBoth('counts one day as one', { en: 'Remember me for 1 day', fa: 'تا ۱ روز مرا به خاطر بسپار' }, async (words) => {
    const label = (await signInPage(NO_NETWORK, { rememberDays: 1 })).find('label:has(input[type="checkbox"])')
    expect(read(label.text())).toBe(words)
  })

  inBoth(
    'has the product and what it is beside it',
    { en: ['· Quadrasense', 'Quadrasense', 'Primary Inventory'], fa: ['· Quadrasense', 'Quadrasense', 'موجودی مرجع'] },
    async (words) => expect(said((await signInPage()).find('aside').element)).toEqual(words),
  )

  it('takes what it stands for from the page that has something of its own to say', () => {
    expect(said(mount(AuthShell, { props: { subtitle: 'Account recovery' } }).find('aside').element)).toEqual([
      '· Quadrasense',
      'Quadrasense',
      'Account recovery',
    ])
  })

  it('keeps a username left to right, beside a password that is', async () => {
    i18n.global.locale.value = 'fa'
    const w = await signInPage()
    for (const name of ['username', 'current-password']) {
      expect(w.find(`input[autocomplete="${name}"]`).element.parentElement!.getAttribute('dir'), name).toBe('ltr')
    }
  })

  warns(
    'a wrong password',
    () => refused(refusal('InvalidCredentials')),
    'Incorrect username or password.',
    'نام کاربری یا رمز عبور نادرست است.',
  )
  warns(
    'a locked account, and when it frees up',
    () => refused(refusal('AccountLocked', { lockedUntil: new Date(Date.now() + 305_000).toISOString() })),
    'Too many failed attempts. Try again shortly, or ask an administrator to unlock the account. Unlocks in 5 minutes.',
    'تلاش‌های ناموفق زیاد بود. کمی بعد دوباره تلاش کنید یا از مدیر سامانه بخواهید قفل حساب را باز کند. قفل حساب ۵ دقیقه بعد باز می‌شود.',
  )
  warns(
    'an account that was turned off',
    () => refused(refusal('AccountDisabled')),
    'This account has been deactivated. Contact an administrator.',
    'این حساب غیرفعال شده است. با مدیر سامانه تماس بگیرید.',
  )
  warns(
    'the limiter',
    () => refused(LIMITER),
    'Too many attempts from this address. Wait a minute and try again.',
    'از این نشانی تلاش‌های زیادی شده است. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  )
  warns('a server that fails', () => refused({ status: 500 }), 'The server responded with 500.', 'سرور با وضعیت 500 پاسخ داد.')
  warns(
    'no network',
    () => refused(NO_NETWORK),
    'Could not reach the server. Check your connection and try again.',
    'ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
  )

  it('keeps what the server says of a fault in its own order', async () => {
    i18n.global.locale.value = 'fa'
    // A sentence the product does not know is shown as the server wrote it.
    const said = 'The directory refused the bind (LDAP 49).'
    const w = await refused({ status: 500, body: { title: said } })
    expect(w.find('[role="alert"] bdi').text()).toBe(said)
  })

  it("says the framework's own failure in the page's language", async () => {
    i18n.global.locale.value = 'fa'
    const w = await refused({
      status: 500,
      body: { title: 'An error occurred while processing your request.', titleCode: 'request.processingFailed' },
    })
    expect(w.find('[role="alert"] bdi').text()).toBe('هنگام پردازش درخواست شما خطایی رخ داد.')
  })

  it('says it again in the other language when the language changes', async () => {
    const w = await refused(refusal('InvalidCredentials'))
    i18n.global.locale.value = 'fa'
    await nextTick()
    expect(alerts(w)).toEqual(['نام کاربری یا رمز عبور نادرست است.'])
    expect(w.find('h1').text()).toBe('خوش آمدید')
  })
})

describe('the other language, before anybody is in', () => {
  afterEach(() => {
    useAppearance().set('language', 'en')
    localStorage.clear()
  })

  const link = (w: Page) => w.find('main > section > :first-child button')

  inBoth(
    'is offered above the form by its own name, marked as that language',
    { en: { name: 'فارسی', lang: 'fa', dir: 'rtl' }, fa: { name: 'English', lang: 'en', dir: 'ltr' } },
    async ({ name, lang, dir }) => {
      const button = link(await signInPage())
      expect(read(button.text())).toBe(name)
      expect(button.attributes('lang')).toBe(lang)
      expect(button.attributes('dir')).toBe(dir)
    },
  )

  it('turns the page to Persian and keeps the choice in this browser, telling the server nothing', async () => {
    const api = fakeApi({ [OPTIONS_PATH]: { status: 200, body: OPTIONS } })
    const { wrapper: w } = await mountPage(LoginPage)
    await settle()
    await link(w).trigger('click')
    await settle()

    expect(i18n.global.locale.value).toBe('fa')
    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
    expect(w.find('h1').text()).toBe('خوش آمدید')
    expect(JSON.parse(localStorage.getItem('sqm.appearance')!).language).toBe('fa')
    expect(read(link(w).text())).toBe('English')
    expect(api.sent.map((s) => s.path)).toEqual([OPTIONS_PATH])
  })

  it('turns a Persian page back to English', async () => {
    useAppearance().set('language', 'fa')
    const w = await signInPage()
    await link(w).trigger('click')
    await settle()
    expect(i18n.global.locale.value).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(w.find('h1').text()).toBe('Welcome back')
  })

  it('is offered while getting back in, too', async () => {
    fakeApi({ [OPTIONS_PATH]: { status: 200, body: OPTIONS } })
    const { wrapper: w } = await mountPage(RecoverPage, '/recover')
    await settle()
    expect(read(link(w).text())).toBe('فارسی')
  })
})

describe('the captcha', () => {
  const CAPTCHA = { captchaRequired: true }
  const captcha = (w: Page) => w.find('fieldset').element

  says('on the page', async () => captcha(await signInPage(NO_NETWORK, CAPTCHA)), {
    en: [
      'Security check',
      '· Persian letters and digits to type into the box below',
      'New picture',
      'Type the characters in the picture, right to left',
      '· Persian keyboard',
      ...'بتج۲۳',
      '· Delete the last character',
      '⌫',
    ],
    fa: [
      'بررسی امنیتی',
      '· حروف و ارقام فارسی که باید در کادر زیر بنویسید',
      'تصویر جدید',
      'نویسه‌های تصویر را از راست به چپ بنویسید',
      '· صفحه‌کلید فارسی',
      ...'بتج۲۳',
      '· پاک کردن آخرین نویسه',
      '⌫',
    ],
  })

  inBoth('while there is no picture', { en: 'No picture', fa: 'تصویری نیست' }, async (words) => {
    fakeApi({ [OPTIONS_PATH]: { status: 200, body: { ...OPTIONS, ...CAPTCHA } }, [`${API}captcha`]: { status: 500 } })
    const { wrapper } = await mountPage(LoginPage)
    await settle()
    expect(read(wrapper.find('fieldset .grid').text())).toBe(words)
  })

  inBoth('while one is being drawn', { en: 'Drawing a picture…', fa: 'در حال ساخت تصویر…' }, async (words) => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      url.includes('/captcha')
        ? new Promise(() => undefined)
        : new Response(JSON.stringify({ ...OPTIONS, ...CAPTCHA }), { headers: { 'Content-Type': 'application/json' } }),
    ))
    const { wrapper } = await mountPage(LoginPage)
    await settle()
    expect(read(wrapper.find('fieldset .grid').text())).toBe(words)
  })

  it('stays Persian and right to left on either page, as its picture is', async () => {
    for (const language of ['en', 'fa'] as const) {
      i18n.global.locale.value = language
      const w = await signInPage(NO_NETWORK, CAPTCHA)
      for (const part of ['fieldset input', 'fieldset [role="group"]']) {
        expect(w.find(part).attributes(), `${part}, ${language}`).toMatchObject({ dir: 'rtl', lang: 'fa' })
      }
    }
  })

  warns(
    'asked for by a refusal',
    () => refused(refusal('CaptchaRequired', { captchaRequired: true })),
    'Type the characters in the picture, then sign in.',
    'نویسه‌های تصویر را بنویسید و سپس وارد شوید.',
  )
  warns(
    'answered wrong',
    async () => {
      const w = await signInPage(refusal('CaptchaRequired', { captchaRequired: true }), CAPTCHA)
      await w.findAll('[role="group"] button')[0]!.trigger('click')
      return signIn(w)
    },
    'Those characters did not match the picture. Try the new one.',
    'نویسه‌ها با تصویر یکسان نبود. تصویر جدید را امتحان کنید.',
  )
})

// ---------------------------------------------------------------------- the second step

describe('the second step', () => {
  async function secondStep(reply: Reply = NO_NETWORK) {
    fakeApi({
      [OPTIONS_PATH]: { status: 200, body: OPTIONS },
      [`${API}login`]: { status: 202, body: { ticket: 't', expiresAt: '2030-01-01T00:00:00Z' } },
      [`${API}login/two-step`]: reply,
    })
    const { wrapper } = await mountPage(LoginPage)
    return signIn(wrapper)
  }

  async function answered(reply: Reply) {
    const w = await secondStep(reply)
    await w.find('input[autocomplete="one-time-code"]').setValue('123456')
    await submit(w)
    return w
  }

  async function withRecoveryCode() {
    const w = await secondStep()
    await w.findAll('button').at(-2)!.trigger('click')
    await settle()
    return w
  }

  says("with the app's code", async () => form(await secondStep()), {
    en: [
      'Two-step sign-in',
      'Enter the six-digit code from your authenticator app.',
      'Authentication code',
      'Verify',
      'Use a recovery code',
      'Start over',
    ],
    fa: [
      'ورود دومرحله‌ای',
      'کد شش‌رقمی برنامه رمزساز خود را وارد کنید.',
      'کد رمزساز',
      'تأیید',
      'استفاده از کد بازیابی',
      'شروع دوباره',
    ],
  })

  says('with a recovery code', async () => form(await withRecoveryCode()), {
    en: [
      'Two-step sign-in',
      'Enter one of the recovery codes you saved. Each works once.',
      'Recovery code',
      '· XXXX-XXXX-XXXX-XXXX',
      'Verify',
      'Use my authenticator app',
      'Start over',
    ],
    fa: [
      'ورود دومرحله‌ای',
      'یکی از کدهای بازیابی ذخیره‌شده خود را وارد کنید. هر کد فقط یک بار کار می‌کند.',
      'کد بازیابی',
      '· XXXX-XXXX-XXXX-XXXX',
      'تأیید',
      'استفاده از برنامه رمزساز',
      'شروع دوباره',
    ],
  })

  it('keeps a code left to right, whichever kind it is', async () => {
    i18n.global.locale.value = 'fa'
    for (const w of [await secondStep(), await withRecoveryCode()]) {
      expect(w.find('form input').element.parentElement!.getAttribute('dir')).toBe('ltr')
    }
  })

  warns(
    'a wrong code',
    () => answered(refusal('InvalidCode')),
    'That code is not right. Use the code showing now, or a recovery code.',
    'این کد درست نیست. کدی را که اکنون نمایش داده می‌شود یا یک کد بازیابی وارد کنید.',
  )
  warns(
    'the limiter',
    () => answered(LIMITER),
    'Too many attempts from this address. Wait a minute and try again.',
    'از این نشانی تلاش‌های زیادی شده است. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  )
  warns(
    'no network',
    () => answered(NO_NETWORK),
    'Could not reach the server. Check your connection and try again.',
    'ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
  )
  warns(
    'a sign-in that ran out, told on the first page',
    () => answered(refusal('ChallengeExpired')),
    'That sign-in has run out of time or attempts. Enter your password again.',
    'مهلت این ورود یا تعداد تلاش‌های آن تمام شد. رمز عبور خود را دوباره وارد کنید.',
  )
  warns(
    'an account locked by wrong codes, told on the first page',
    () => answered(refusal('AccountLocked')),
    'Too many failed attempts. Try again shortly, or ask an administrator to unlock the account.',
    'تلاش‌های ناموفق زیاد بود. کمی بعد دوباره تلاش کنید یا از مدیر سامانه بخواهید قفل حساب را باز کند.',
  )

  it('tells on the first page in the language of the moment, not of the refusal', async () => {
    const w = await answered(refusal('ChallengeExpired'))
    i18n.global.locale.value = 'fa'
    await nextTick()
    expect(alerts(w)).toEqual(['مهلت این ورود یا تعداد تلاش‌های آن تمام شد. رمز عبور خود را دوباره وارد کنید.'])
  })

  it('tells nothing of someone who chose to start over', async () => {
    const w = await secondStep()
    await w.findAll('button').at(-1)!.trigger('click')
    await settle()
    expect(w.find('h1').text()).toBe('Welcome back')
    expect(alerts(w)).toEqual([])
  })
})

// ---------------------------------------------------------------------- recovery

describe('recovery', () => {
  async function recovery(routes: Record<string, Reply | Reply[]> = {}, options: object = {}) {
    fakeApi({
      [OPTIONS_PATH]: { status: 200, body: { ...OPTIONS, ...options } },
      [`${API}captcha`]: PICTURE,
      ...routes,
    })
    const { wrapper } = await mountPage(RecoverPage, '/recover')
    await settle()
    return wrapper
  }

  async function asked(start: Reply | Reply[], complete: Reply = NO_NETWORK, options: object = {}) {
    const w = await recovery({ [`${API}recovery/start`]: start, [`${API}recovery/complete`]: complete }, options)
    await w.find('input[autocomplete="username"]').setValue('a.person')
    await submit(w)
    return w
  }

  const atCode = (complete?: Reply, options?: object) => asked({ status: 202 }, complete, options)

  async function fillIn(w: Page, password = GOOD_PASSWORD, again = password) {
    await w.find('input[autocomplete="one-time-code"]').setValue('123456')
    const [first, second] = w.findAll('input[autocomplete="new-password"]')
    await first!.setValue(password)
    await second!.setValue(again)
    return w
  }

  async function finished(complete: Reply) {
    const w = await fillIn(await atCode(complete))
    await submit(w)
    return w
  }

  inBoth(
    'has its name beside it',
    { en: ['· Quadrasense', 'Quadrasense', 'Account recovery'], fa: ['· Quadrasense', 'Quadrasense', 'بازیابی حساب'] },
    async (words) => expect(said((await recovery()).find('aside').element)).toEqual(words),
  )

  says(
    'where no code can be sent',
    async () => form(await recovery({}, { recoverByEmail: false, recoverBySms: false })),
    {
      en: [
        'Forgot your password?',
        'This system cannot send recovery codes. An administrator can reset your password from the Users page.',
        'Back to sign in',
      ],
      fa: [
        'رمز عبور خود را فراموش کرده‌اید؟',
        'این سامانه نمی‌تواند کد بازیابی بفرستد. مدیر سامانه می‌تواند رمز عبور شما را از صفحه کاربران بازنشانی کند.',
        'بازگشت به ورود',
      ],
    },
  )

  says('who it is', async () => form(await recovery()), {
    en: [
      'Forgot your password?',
      'We will send a code to the email address or phone number you verified on your profile.',
      'Username, email or phone*',
      'Send the code by',
      '· Send the code by',
      'Email',
      'Text message',
      'Send code',
      'Back to sign in',
    ],
    fa: [
      'رمز عبور خود را فراموش کرده‌اید؟',
      'کدی به نشانی ایمیل یا شماره تلفنی می‌فرستیم که در نمایه خود تأیید کرده‌اید.',
      'نام کاربری، ایمیل یا تلفن*',
      'روش ارسال کد',
      '· روش ارسال کد',
      'ایمیل',
      'پیامک',
      'ارسال کد',
      'بازگشت به ورود',
    ],
  })

  says('the code, sent by email', async () => form(await atCode()), {
    en: [
      'Enter your code',
      'If that account has a verified email address, a code is on its way. It works for 10 minutes.',
      'Code*',
      'New password*',
      '· Show password',
      'At least 12 characters. A few unrelated words work well.',
      'Repeat the new password*',
      '· Show password',
      'Set new password',
      'Send another code in 60s',
      'Back to sign in',
    ],
    fa: [
      'کد خود را وارد کنید',
      'اگر آن حساب نشانی ایمیل تأییدشده داشته باشد، کد در راه است و تا ۱۰ دقیقه معتبر است.',
      'کد*',
      'رمز عبور جدید*',
      '· نمایش رمز عبور',
      'حداقل ۱۲ نویسه. چند واژه بی‌ربط به هم انتخاب خوبی است.',
      'تکرار رمز عبور جدید*',
      '· نمایش رمز عبور',
      'ثبت رمز عبور جدید',
      'ارسال دوباره کد، ۶۰ ثانیه دیگر',
      'بازگشت به ورود',
    ],
  })

  inBoth(
    'the code, sent by text message, for one minute',
    {
      en: 'If that account has a verified phone number, a code is on its way. It works for 1 minute.',
      fa: 'اگر آن حساب شماره تلفن تأییدشده داشته باشد، کد در راه است و تا ۱ دقیقه معتبر است.',
    },
    async (words) => {
      const w = await atCode(NO_NETWORK, { recoverByEmail: false, codeMinutes: 1 })
      expect(read(w.find('header p').text())).toBe(words)
    },
  )

  inBoth('another code, once the wait is over', { en: 'Send another code', fa: 'ارسال دوباره کد' }, async (words) => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const w = await atCode()
    vi.advanceTimersByTime(60_000)
    await nextTick()
    const again = w.findAll('button').at(-1)!
    expect(again.text()).toBe(words)
    expect(again.attributes('disabled')).toBeUndefined()
  })

  says('done', async () => form(await finished({ status: 204 })), {
    en: ['Password changed', 'Every device has been signed out. Sign in with your new password.', 'Go to sign in'],
    fa: ['رمز عبور تغییر کرد', 'از همه دستگاه‌ها خارج شدید. با رمز عبور جدید وارد شوید.', 'رفتن به صفحه ورود'],
  })

  it('keeps who it is and the code left to right', async () => {
    i18n.global.locale.value = 'fa'
    const direction = (w: Page, name: string) =>
      w.find(`input[autocomplete="${name}"]`).element.parentElement!.getAttribute('dir')
    expect(direction(await recovery(), 'username')).toBe('ltr')
    expect(direction(await atCode(), 'one-time-code')).toBe('ltr')
  })

  const UNREACHABLE = {
    en: 'Could not reach the server. Check your connection and try again.',
    fa: 'ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
  }
  const LIMITED = {
    en: 'Too many attempts from this address. Wait a minute and try again.',
    fa: 'از این نشانی تلاش‌های زیادی شده است. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  }

  warns(
    'options that cannot be read',
    async () => {
      fakeApi({ [OPTIONS_PATH]: NO_NETWORK })
      return (await mountPage(RecoverPage, '/recover')).wrapper
    },
    UNREACHABLE.en,
    UNREACHABLE.fa,
  )
  warns('asking, with no network', () => asked(NO_NETWORK), UNREACHABLE.en, UNREACHABLE.fa)
  warns('asking too often', () => asked(LIMITER), LIMITED.en, LIMITED.fa)
  warns('asking a server that fails', () => asked({ status: 500 }), 'Something went wrong.', 'مشکلی پیش آمد.')
  warns(
    'a captcha not answered',
    () => asked(invalid('captcha')),
    'Type the characters in the picture.',
    'نویسه‌های تصویر را بنویسید.',
  )
  warns(
    'a captcha answered wrong',
    async () => {
      const w = await asked(invalid('captcha'))
      await w.findAll('[role="group"] button')[0]!.trigger('click')
      await submit(w)
      return w
    },
    'Those characters did not match the picture. Try the new one.',
    'نویسه‌ها با تصویر یکسان نبود. تصویر جدید را امتحان کنید.',
  )

  warns('finishing, with no network', () => finished(NO_NETWORK), UNREACHABLE.en, UNREACHABLE.fa)
  warns('finishing too often', () => finished(LIMITER), LIMITED.en, LIMITED.fa)
  warns('finishing on a server that fails', () => finished({ status: 500 }), 'Something went wrong.', 'مشکلی پیش آمد.')
  warns(
    'a wrong code',
    () => finished(invalid('code')),
    'That code is not right, or it has expired. Ask for a new one.',
    'این کد درست نیست یا منقضی شده است. کد جدیدی بخواهید.',
  )
  warns(
    'a wrong code, and a captcha from now on',
    () => finished(invalid('code', 'captcha')),
    ['That code is not right, or it has expired. Ask for a new one.', 'Type the characters in the picture as well.'],
    ['این کد درست نیست یا منقضی شده است. کد جدیدی بخواهید.', 'نویسه‌های تصویر را هم بنویسید.'],
  )
  warns(
    'the captcha alone, not answered',
    () => finished(invalid('captcha')),
    'Type the characters in the picture.',
    'نویسه‌های تصویر را بنویسید.',
  )
  warns(
    'a password too short',
    async () => fillIn(await atCode(), 'short'),
    'At least 12 characters.',
    'حداقل ۱۲ نویسه.',
  )
  warns(
    'two passwords that differ',
    async () => fillIn(await atCode(), GOOD_PASSWORD, 'another one altogether'),
    'The two passwords differ.',
    'دو رمز عبور یکسان نیستند.',
  )

  it('keeps what the server says of a fault, or of a password, in its own order', async () => {
    i18n.global.locale.value = 'fa'
    const first = await asked({ status: 409, body: { title: 'Try again later.' } })
    expect(first.find('[role="alert"] bdi').text()).toBe('Try again later.')

    const last = await finished({ status: 409, body: { title: 'Try again later.' } })
    expect(last.find('[role="alert"] bdi').text()).toBe('Try again later.')

    const password = await finished(invalid('newPassword'))
    expect(password.find('[role="alert"] bdi').text()).toBe('as the server says it')
  })
})

// ---------------------------------------------------------------------- a new password

describe('a new password, before anything else', () => {
  async function page(reply: Reply = NO_NETWORK) {
    fakeApi({ [`${API}me`]: { status: 200, body: ME }, [`${API}me/password`]: reply })
    const { wrapper } = await mountPage(ForcedPasswordChangePage)
    await settle()
    return wrapper
  }

  async function fillIn(w: Page, next = GOOD_PASSWORD, again = next) {
    await w.find('input[autocomplete="current-password"]').setValue('the old one')
    const [first, second] = w.findAll('input[autocomplete="new-password"]')
    await first!.setValue(next)
    await second!.setValue(again)
    return w
  }

  async function sent(reply: Reply) {
    const w = await fillIn(await page(reply))
    await submit(w)
    return w
  }

  says('the page', async () => form(await page()), {
    en: [
      'Choose a new password',
      'Signed in as A Person. Your account was set up with a temporary password, or an administrator has reset it.',
      'Current password*',
      '· Show password',
      'New password*',
      '· Show password',
      'At least 12 characters. A passphrase of a few words is ideal.',
      'Confirm new password*',
      '· Show password',
      'Changing your password signs you out everywhere except this browser.',
      'Change password',
      'Sign out instead',
    ],
    fa: [
      'رمز عبور جدیدی انتخاب کنید',
      'با نام A Person وارد شده‌اید. حساب شما با رمز عبور موقت ساخته شده، یا مدیر سامانه آن را بازنشانی کرده است.',
      'رمز عبور فعلی*',
      '· نمایش رمز عبور',
      'رمز عبور جدید*',
      '· نمایش رمز عبور',
      'حداقل ۱۲ نویسه. عبارتی از چند واژه بهترین انتخاب است.',
      'تکرار رمز عبور جدید*',
      '· نمایش رمز عبور',
      'با تغییر رمز عبور، از همه جا جز این مرورگر خارج می‌شوید.',
      'تغییر رمز عبور',
      'خروج از حساب',
    ],
  })

  inBoth('changed', { en: 'Password changed.', fa: 'رمز عبور تغییر کرد.' }, async (words) => {
    expect((await sent({ status: 204 })).find('[role="status"]').text()).toBe(words)
  })

  warns('too short', async () => fillIn(await page(), 'short'), 'Use at least 12 characters.', 'حداقل ۱۲ نویسه لازم است.')
  warns(
    'two that differ',
    async () => fillIn(await page(), GOOD_PASSWORD, 'another one altogether'),
    'The two passwords do not match.',
    'دو رمز عبور یکسان نیستند.',
  )
  warns(
    'the old one wrong',
    () => sent(invalid('currentPassword')),
    'That is not your current password.',
    'این رمز عبور فعلی شما نیست.',
  )
  warns('a server that fails', () => sent({ status: 500 }), 'The server responded with 500.', 'سرور با وضعیت 500 پاسخ داد.')
  warns(
    'no network',
    () => sent(NO_NETWORK),
    'Could not reach the server. Check your connection and try again.',
    'ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
  )

  it('keeps what the server says in its own order', async () => {
    i18n.global.locale.value = 'fa'
    expect((await sent(invalid('newPassword'))).find('[role="alert"] bdi').text()).toBe('as the server says it')
    const fault = await sent({ status: 409, body: { title: 'Try again later.' } })
    expect(fault.find('[role="alert"] bdi').text()).toBe('Try again later.')
  })
})

// ---------------------------------------------------------------------- an authenticator

describe('setting up an authenticator', () => {
  async function page(setup: Reply = SETUP, confirm: Reply = NO_NETWORK, everyone = true) {
    fakeApi({
      [`${API}me`]: { status: 200, body: ME },
      [OPTIONS_PATH]: { status: 200, body: { ...OPTIONS, twoStepRequiredForEveryone: everyone } },
      [`${API}me/two-step/setup`]: setup,
      [`${API}me/two-step/confirm`]: confirm,
    })
    const { wrapper } = await mountPage(ForcedTwoStepPage)
    await settle()
    return wrapper
  }

  async function withPassword(setup: Reply = SETUP, confirm?: Reply) {
    const w = await page(setup, confirm)
    await w.find('input[autocomplete="current-password"]').setValue('a-password')
    await submit(w)
    return w
  }

  async function withCode(confirm: Reply) {
    const w = await withPassword(SETUP, confirm)
    await w.find('input[autocomplete="one-time-code"]').setValue('123456')
    await submit(w)
    return w
  }

  const CODES: Reply = { status: 200, body: { codes: ['7K2M-9QXT-4HNP-W3RD', 'AAAA-BBBB-CCCC-DDDD'] } }
  const HEAD = {
    en: ['Set up two-step sign-in', 'Signed in as A Person. Every account needs it before it can be used.'],
    fa: ['راه‌اندازی ورود دومرحله‌ای', 'با نام A Person وارد شده‌اید. هر حسابی پیش از استفاده به آن نیاز دارد.'],
  }

  says('the password first', async () => form(await page()), {
    en: [
      ...HEAD.en,
      'Two-step sign-in asks for a code from an app on your phone or computer each time you sign in, so a stolen password is not enough. Any authenticator app works.',
      'Your password',
      '· Show password',
      'Continue',
      'Sign out instead',
    ],
    fa: [
      ...HEAD.fa,
      'ورود دومرحله‌ای هر بار هنگام ورود، کدی از برنامه‌ای روی گوشی یا رایانه شما می‌خواهد؛ پس رمز عبورِ دزدیده‌شده به‌تنهایی کافی نیست. هر برنامه رمزسازی کار می‌کند.',
      'رمز عبور شما',
      '· نمایش رمز عبور',
      'ادامه',
      'خروج از حساب',
    ],
  })

  inBoth(
    'why, where only a role asks for it',
    {
      en: 'Signed in as A Person. A role you hold requires it before you can continue.',
      fa: 'با نام A Person وارد شده‌اید. یکی از نقش‌های شما پیش از ادامه به آن نیاز دارد.',
    },
    async (words) => expect(read((await page(SETUP, NO_NETWORK, false)).find('h1 + p').text())).toBe(words),
  )

  says('then the key', async () => form(await withPassword()), {
    en: [
      ...HEAD.en,
      '· QR code for your authenticator app',
      'Scan this with your authenticator app.',
      'Cannot scan it? Add an account by hand with this key:',
      'JBSWY3DPEHPK3PXP',
      'Then enter the code it shows',
      'Turn on',
      'Sign out instead',
    ],
    fa: [
      ...HEAD.fa,
      '· کد QR برای برنامه رمزساز شما',
      'این کد را با برنامه رمزساز خود اسکن کنید.',
      'نمی‌توانید اسکن کنید؟ حساب را با این کلید دستی اضافه کنید:',
      'JBSWY3DPEHPK3PXP',
      'سپس کدی را که نشان می‌دهد وارد کنید',
      'فعال کردن',
      'خروج از حساب',
    ],
  })

  says('then the recovery codes', async () => form(await withCode(CODES)), {
    en: [
      ...HEAD.en,
      'Two-step sign-in is on. Every other device has been signed out.',
      'Save these recovery codes somewhere safe. If you lose your phone, each one signs you in once. They will not be shown again.',
      '· Recovery codes',
      '7K2M-9QXT-4HNP-W3RD',
      'AAAA-BBBB-CCCC-DDDD',
      'Copy',
      'Download',
      'I have saved my recovery codes',
      'Done',
      'Sign out instead',
    ],
    fa: [
      ...HEAD.fa,
      'ورود دومرحله‌ای فعال شد. از همه دستگاه‌های دیگر خارج شدید.',
      'این کدهای بازیابی را در جای امنی نگه دارید. اگر گوشی خود را گم کنید، با هر کد یک بار می‌توانید وارد شوید. این کدها دوباره نمایش داده نمی‌شوند.',
      '· کدهای بازیابی',
      '7K2M-9QXT-4HNP-W3RD',
      'AAAA-BBBB-CCCC-DDDD',
      'کپی',
      'دانلود',
      'کدهای بازیابی را ذخیره کرده‌ام',
      'پایان',
      'خروج از حساب',
    ],
  })

  it('keeps the key and the codes left to right', async () => {
    i18n.global.locale.value = 'fa'
    expect((await withPassword()).find('code').attributes('dir')).toBe('ltr')
    expect((await withCode(CODES)).find('ul').attributes('dir')).toBe('ltr')
  })

  warns(
    'a wrong password',
    () => withPassword(invalid('currentPassword')),
    'That is not your current password.',
    'این رمز عبور فعلی شما نیست.',
  )
  warns(
    'a password tried too often',
    () => withPassword(LIMITER),
    'Too many attempts. Wait a minute and try again.',
    'تلاش‌ها زیاد بود. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  )
  warns('a server that fails', () => withPassword({ status: 500 }), 'Something went wrong.', 'مشکلی پیش آمد.')
  warns(
    'no network',
    () => withPassword(NO_NETWORK),
    'Could not reach the server. Check your connection and try again.',
    'ارتباط با سرور برقرار نشد. اتصال خود را بررسی کنید و دوباره تلاش کنید.',
  )
  warns(
    'a wrong code',
    () => withCode(invalid('code')),
    'That code is not right, or it has expired.',
    'این کد درست نیست یا منقضی شده است.',
  )
  warns(
    'a code tried too often',
    () => withCode(LIMITER),
    'Too many attempts. Wait a minute and try again.',
    'تلاش‌ها زیاد بود. یک دقیقه صبر کنید و دوباره تلاش کنید.',
  )

  it('keeps what the server says in its own order', async () => {
    i18n.global.locale.value = 'fa'
    const reply: Reply = { status: 409, body: { title: 'Conflict', detail: 'Two-step sign-in is already on.' } }
    expect((await withPassword(reply)).find('[role="alert"] bdi').text()).toBe('Two-step sign-in is already on.')
    expect((await withCode(reply)).find('[role="alert"] bdi').text()).toBe('Two-step sign-in is already on.')
  })
})

describe('the recovery codes', () => {
  const CODES = ['7K2M-9QXT-4HNP-W3RD', 'AAAA-BBBB-CCCC-DDDD']
  const button = (w: Page, at: number) => w.findAll('button')[at]!

  inBoth('say when they are copied', { en: 'Copied.', fa: 'کپی شد.' }, async (words) => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    const w = mount(RecoveryCodesList, { props: { codes: CODES } })
    await button(w, 0).trigger('click')
    await settle()
    expect(writeText).toHaveBeenCalledWith(CODES.join('\n'))
    expect(w.find('[role="status"]').text()).toBe(words)
  })

  inBoth(
    'download with a heading in the page language',
    {
      en: ['Quadrasense recovery codes', 'Each works once.'],
      fa: ['کدهای بازیابی Quadrasense', 'هر کد یک بار کار می‌کند.'],
    },
    async (words) => {
      const files: Blob[] = []
      vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
        files.push(file as Blob)
        return 'blob:codes'
      })
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)

      await button(mount(RecoveryCodesList, { props: { codes: CODES } }), 1).trigger('click')

      expect(await files[0]!.text()).toBe([...words, '', ...CODES, ''].join('\n'))
    },
  )
})

// ---------------------------------------------------------------------- no access

describe('the page for someone without access', () => {
  async function page(at: string, me: Reply = { status: 200, body: ME }) {
    fakeApi({ [`${API}me`]: me })
    const { wrapper } = await mountPage(NoAccessPage, at)
    await settle()
    return wrapper
  }

  const ASK = {
    en: 'Ask an administrator to grant it. Quoting the permission name above will save them guessing which one you need.',
    fa: 'از مدیر سامانه بخواهید آن را به شما بدهد. نام مجوز بالا را هم بگویید تا لازم نباشد حدس بزند کدام را نیاز دارید.',
  }

  says('one permission', async () => form(await page('/login?permission=tac.activate')), {
    en: [
      'You do not have access',
      'Your account (a.person) cannot open that page. It requires the tac.activate permission.',
      ASK.en,
      'You currently hold',
      'Administrator, Analyst · 3 permissions',
      'Go to the dashboard',
      'Back',
    ],
    fa: [
      'دسترسی ندارید',
      'حساب شما (a.person) نمی‌تواند آن صفحه را باز کند. آن صفحه به مجوز tac.activate نیاز دارد.',
      ASK.fa,
      'آنچه اکنون دارید',
      'Administrator، Analyst · ۳ مجوز',
      'رفتن به داشبورد',
      'بازگشت',
    ],
  })

  says(
    'either of two, for someone with nothing',
    async () =>
      form(
        await page('/login?permission=lookup.subscriber%20or%20explorer.query', {
          status: 200,
          body: { ...ME, roles: [], permissions: [] },
        }),
      ),
    {
      en: [
        'You do not have access',
        'Your account (a.person) cannot open that page. It requires the lookup.subscriber or explorer.query permission.',
        ASK.en,
        'You currently hold',
        'no role · no permissions',
        'Go to the dashboard',
        'Back',
      ],
      fa: [
        'دسترسی ندارید',
        'حساب شما (a.person) نمی‌تواند آن صفحه را باز کند. آن صفحه به مجوز lookup.subscriber یا explorer.query نیاز دارد.',
        ASK.fa,
        'آنچه اکنون دارید',
        'بدون نقش · بدون مجوز',
        'رفتن به داشبورد',
        'بازگشت',
      ],
    },
  )

  says('an address that names none, before anyone is known', async () => form(await page('/login', { status: 401 })), {
    en: ['You do not have access', 'Your account cannot open that page.', ASK.en, 'Go to the dashboard', 'Back'],
    fa: ['دسترسی ندارید', 'حساب شما نمی‌تواند آن صفحه را باز کند.', ASK.fa, 'رفتن به داشبورد', 'بازگشت'],
  })

  it('keeps each name and each code in its own order', async () => {
    i18n.global.locale.value = 'fa'
    const w = await page('/login?permission=lookup.subscriber%20or%20explorer.query')
    expect(w.findAll('code').map((c) => [c.text(), c.attributes('dir')])).toEqual([
      ['lookup.subscriber', 'ltr'],
      ['explorer.query', 'ltr'],
    ])
    expect(w.findAll('bdi').map((b) => b.text())).toEqual(['a.person', 'Administrator', 'Analyst'])
  })
})

// ---------------------------------------------------------------------- the reasons

describe('why a sign-in was refused', () => {
  const failure = (more: object) =>
    ({ status: 'InvalidCredentials', message: 'x', lockedUntil: null, captchaRequired: false, ...more }) as LoginFailure

  it("is told in the server's own sentence where the page has no words for it", () => {
    const unknown = failure({ status: 'OutsideHours', message: 'Come back at eight.' })
    expect(failureWords(unknown)).toBe('Come back at eight.')

    i18n.global.locale.value = 'fa'
    expect(failureWords(unknown)).toBe('\u2068Come back at eight.\u2069')
  })

  it('says when an account frees up only where it knows', () => {
    const until = new Date(Date.now() + 305_000).toISOString()
    expect(failureWords(failure({ status: 'AccountLocked', lockedUntil: until }))).toMatch(/ Unlocks in 5 minutes\.$/)
    expect(failureWords(failure({ status: 'AccountLocked' }))).not.toContain('Unlocks')
    expect(failureWords(failure({ lockedUntil: until }))).toBe('Incorrect username or password.')
  })
})
