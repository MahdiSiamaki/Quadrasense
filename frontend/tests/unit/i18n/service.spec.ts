import { afterEach, describe, expect, it } from 'vitest'
import { riskReason, type RiskReason } from '@/api/risk'
import { modelReadiness } from '@/api/modelArrivals'
import { planNote } from '@/i18n/service'
import { ApiError } from '@/api/client'
import { i18n, setLanguage } from '@/i18n'
import { roleName, serviceText } from '@/i18n/service'
import en from '@/i18n/locales/en.json'
import fa from '@/i18n/locales/fa.json'

describe('PI text on the remaining pages', () => {
  afterEach(() => setLanguage('en'))

  it('uses first appearance progress from the response without translating unknown reasons', () => {
    const status = {
      ready: false, dataStart: '2026-01-26', dataThrough: null, notReadyCode: 'models.writing',
      notReady: 'Original explanation', daysWritten: 120, daysInLog: 233,
    }
    expect(modelReadiness(status)).toBe(status.notReady)
    setLanguage('fa')
    expect(modelReadiness(status)).toContain('۱۲۰ روز از ۲۳۳ روز')
    expect(modelReadiness({ ...status, daysWritten: 0 })).toContain('۰ روز از ۲۳۳ روز')
    expect(modelReadiness({ ...status, daysWritten: null })).toBe(status.notReady)
    expect(modelReadiness({ ...status, notReadyCode: 'models.notDeployed' })).toBe(fa.service.modelsNotDeployed)
    expect(modelReadiness({ ...status, notReadyCode: 'unknown' })).toBe(status.notReady)
  })

  it('uses the request failure code while preserving the original and unknown diagnostics', () => {
    const title = 'An error occurred while processing your request.'
    const raw = { title, titleCode: 'request.processingFailed' }
    const error = new ApiError(500, raw, null)
    setLanguage('fa')
    expect(error.problem?.title).toBe(fa.service.processingFailed)
    expect(new ApiError(500, { title }, null).message).toBe(fa.service.processingFailed)
    expect(new ApiError(500, { ...raw, title: 'Reworded by the server' }, null).message).toBe(fa.service.processingFailed)
    expect(new ApiError(500, { title: 'Unrecognised diagnostic' }, null).message).toBe('Unrecognised diagnostic')
    expect(error.rawProblem).toEqual({ title, titleCode: 'request.processingFailed' })
    setLanguage('en')
    expect(error.problem).toEqual(raw)
  })

  it('translates only the original name of a built-in role', () => {
    const role = { id: 8, displayName: 'Viewer', code: 'viewer' }
    expect(roleName(role)).toBe('Viewer')
    setLanguage('fa')
    expect(roleName(role)).toBe('مشاهده‌گر')
    expect(roleName({ ...role, code: 'custom' })).toBe('Viewer')
    expect(roleName({ ...role, displayName: 'Custom label' })).toBe('Custom label')
  })

  it('switches catalogue and API prose without altering the underlying document', () => {
    const source = 'Updating the binding history'
    expect(serviceText(source)).toBe(source)
    setLanguage('fa')
    expect(serviceText(source)).toBe('به‌روزرسانی تاریخچهٔ پیوندها')
    expect(serviceText('View dashboards')).toBe('مشاهدهٔ داشبوردها')
    expect(serviceText('The changes,  in key order.')).toBe('تغییرات به ترتیب کلید.')
    expect(serviceText('New description: 123')).toBe('New description: 123')
    expect(serviceText(null)).toBe('')
    setLanguage('en')
    expect(serviceText(source)).toBe(source)
  })

  it('preserves machine fields and diagnostics when displaying a password error', () => {
    const raw = { detail: 'That is not your current password.', errors: { newPassword: ['Use at least 12 characters.'] } }
    const error = new ApiError(400, raw, 'ABC-123')
    setLanguage('fa')
    expect(error.problem?.detail).toBe('رمز عبور فعلی اشتباه است.')
    expect(error.fieldErrors).toEqual([{ field: 'newPassword', message: 'دست‌کم ۱۲ نویسه وارد کنید.' }])
    expect(error.rawProblem).toBe(raw)
    expect(error.correlationId).toBe('ABC-123')
    setLanguage('en')
    expect(error.problem).toEqual(raw)
  })

  it('uses the language’s plural forms without an English suffix in Persian', () => {
    const bindings = (n: number) => i18n.global.t('screens.devices.binding', { v0: n }, n)
    expect(bindings(1)).toBe('1 binding')
    expect(bindings(2)).toBe('2 bindings')
    setLanguage('fa')
    expect(bindings(2)).toBe('2 پیوند')
  })

  it('retains the evidence limits, dates and version of a risk finding', () => {
    const reason: RiskReason = {
      rule: 'HighDeviceCount30', level: 'Anomaly', value: 9, threshold: 4, capped: true,
      text: 'This SIM (IMSI) was added to 9 different IMEIs in the 30 days to 2026-01-30 (25 of 30 days have data) '
        + '(threshold: more than 4; rules v1). Most of this entity\'s evidence in the window was set aside '
        + 'as feed defects, so it is not assessed as a risk.',
    }
    expect(riskReason(reason)).toBe(reason.text)
    setLanguage('fa')
    const result = riskReason(reason)
    for (const term of ['۹', '۳۰', '۲۵', '۴', 'v1', 'نقص داده']) expect(result).toContain(term)
    const future = { ...reason, text: 'A new explanation.' }
    expect(riskReason(future)).toBe(future.text)
    expect(planNote('Read by SIM: the copy of current state sorted by IMSI.')).toContain('سیم‌کارت')
    expect(planNote('New rule')).toBe('New rule')
  })

  it('says in Persian how much of an entry was set aside, and why a whole list is held', () => {
    const says = (rule: string, unit: string, caveat: string, more: Partial<RiskReason> = {}) => riskReason({
      rule, level: 'Anomaly', value: 9, threshold: 4, capped: true, setAside: null, additions: null,
      text: `${unit} in the 7 days to 2026-01-30 (7 of 7 days have data) (threshold: more than 4; rules v1). ${caveat}`, ...more,
    })
    const added = 'This SIM (IMSI) was added to 9 different IMEIs'
    const changed = 'This number had 9 days with a SIM change'
    setLanguage('fa')

    const some = says('RapidDeviceChange7', added, '3 of its 12 additions were set aside as feed defects.', { setAside: 3, additions: 12 })
    expect(some).toContain('۳ مورد از ۱۲ اضافه')
    const changes = says('RepeatedSimChange7', changed, '1 of its 12 SIM changes was set aside as a feed defect.', { setAside: 1, additions: 12 })
    expect(changes).toContain('۱ مورد از ۱۲ تعویض سیم‌کارت')
    const whole = says('RepeatedSimChange7', changed,
      'Shown as an anomaly: this list holds 1,103 entries against 49 in the clean reference month, so it is held as a whole.')
    expect(whole).toContain('۱٬۱۰۳ مورد')
    expect(whole).toContain('۴۹')
    for (const text of [some, changes, whole]) expect(text).not.toMatch(/anomaly|set aside/)
  })

  it('has a matching Persian message for every English source key', () => {
    function paths(value: object, prefix = ''): string[] {
      return Object.entries(value).flatMap(([key, child]) =>
        typeof child === 'string' ? [prefix + key] : paths(child, prefix + key + '.'),
      )
    }
    expect(paths(fa).sort()).toEqual(paths(en).sort())
  })
})
