import { ApiError } from '@/api/client'
import { i18n } from '@/i18n'

/**
 * What went wrong with a dashboard request, in words, the way the other dialogs say it. A sentence of the server's is in
 * English for now (docs/architecture/22-internationalization.md, step 5), so whoever draws this isolates it.
 */
export function problemText(error: unknown): string | null {
  const t = i18n.global.t
  if (!error) return null
  if (error instanceof ApiError) {
    if (error.status === 404) return t('dashboard.errors.gone')
    if (conflictOf(error)) return t('dashboard.errors.changed')
    return (
      error.fieldErrors[0]?.message ??
      error.problem?.detail ??
      error.problem?.title ??
      t('dashboard.errors.responded', { status: String(error.status) })
    )
  }
  return error instanceof Error && error.message ? `${t('dashboard.errors.somethingWrong')} ${error.message}` : t('dashboard.errors.unreachable')
}

/** The revision that won a save, from a 409 "Changed since you opened it". */
export function conflictOf(error: unknown): { currentRevision: number; updatedAt: string | null; updatedBy: string | null } | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  const problem = error.problem as (Record<string, unknown> & { title?: string }) | null
  if (!problem || typeof problem.currentRevision !== 'number') return null
  return {
    currentRevision: problem.currentRevision,
    updatedAt: typeof problem.updatedAt === 'string' ? problem.updatedAt : null,
    updatedBy: typeof problem.updatedBy === 'string' ? problem.updatedBy : null,
  }
}
