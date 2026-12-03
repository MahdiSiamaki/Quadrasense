import type { LoginFailure } from '@/api/auth'
import { i18n } from '@/i18n'
import { formatRelative, isolated } from '@/lib/format'

/**
 * Why a sign-in was refused, in the page's language, and when a locked account frees up.
 *
 * The server names the reason by a code, and the words are ours. Its own sentence is kept for a reason
 * this page does not know. "CaptchaRequired" says only that the captcha stands in the way: where an
 * answer was sent, it was the wrong one.
 */
export function failureWords(failure: LoginFailure, answered = false): string {
  const { t, te } = i18n.global

  if (failure.status === 'CaptchaRequired') return t(answered ? 'auth.captcha.wrong' : 'auth.captcha.toSignIn')

  const key = `auth.failures.${failure.status}`
  const words = te(key, 'en') ? t(key) : isolated(failure.message)

  return failure.status === 'AccountLocked' && failure.lockedUntil
    ? `${words} ${t('auth.unlocks', { when: formatRelative(failure.lockedUntil) })}`
    : words
}
