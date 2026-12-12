import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { setLanguage } from '@/i18n'
import { typeLabel, type OpenApiDocument } from '@/lib/openapi'

afterEach(() => {
  setLanguage('en')
  vi.unstubAllGlobals()
})

it('asks for the active language and prefers the UTF-8 filename over the ASCII fallback', async () => {
  const request = vi.fn(async (_url: string, _init: RequestInit) =>
    new Response('tac\n00123456', {
      headers: { 'Content-Disposition': "attachment; filename=download.csv; filename*=UTF-8''%D9%85%D8%AF%D9%84.csv" },
    }),
  )
  vi.stubGlobal('fetch', request)
  setLanguage('fa')
  const file = await api.download('/api/v1/dashboards/export/csv', {})
  expect(file.filename).toBe('مدل.csv')
  expect(new Headers(request.mock.calls[0]![1].headers).get('Accept-Language')).toBe('fa')
})

it('keeps API type names while translating the surrounding words', () => {
  const doc = {} as OpenApiDocument
  const schema = { type: 'array', items: { type: ['string', 'null'] } }
  expect(typeLabel(doc, schema)).toBe('array of string or null')
  setLanguage('fa')
  expect(typeLabel(doc, schema)).toBe('آرایه‌ای از string یا null')
})
