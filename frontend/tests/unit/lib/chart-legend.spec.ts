import { afterEach, expect, it } from 'vitest'
import { setLanguage } from '@/i18n'
import { legendLines } from '@/lib/chart-legend'

afterEach(() => setLanguage('en'))

it('starts the top line with the first Persian class and reserves space for both lines', () => {
  setLanguage('fa')
  const names = ['آماده برای نسل چهارم', 'آماده برای اینترنت اشیا', 'در معرض قطع', 'ارزیابی‌پذیر نیست']
  const legend = legendLines(names, 260, () => ({ width: 100, height: 12 }))
  expect(legend.lines.map((line) => line.data)).toEqual([[names[1], names[0]], [names[3], names[2]]])
  expect(legend.lines.map((line) => line.top)).toEqual([0, 20])
  expect(legend.end).toBe(37)
})
