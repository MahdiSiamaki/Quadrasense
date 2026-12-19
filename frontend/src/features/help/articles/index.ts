import { shallowRef } from 'vue'
import type articles from './en.json'

export type ArticleId = keyof typeof articles
export interface Article {
  title: string
  short: string
  parts: Partial<Record<'what' | 'use' | 'how' | 'limits' | 'misread', string>>
}

export const links: Record<ArticleId, { module: string; related: ArticleId[] }> = {
  dashboards: { module: 'dashboards', related: ['binding'] },
  binding: { module: 'counting', related: ['dashboards'] },
  risk: { module: 'risk', related: ['levels', 'threshold'] },
  levels: { module: 'risk', related: ['risk', 'threshold'] },
  threshold: { module: 'risk', related: ['risk', 'levels'] },
  logs: { module: 'monitoring', related: [] },
}

export const reading = shallowRef<{ id: ArticleId; trigger: HTMLElement } | null>(null)

export function closeArticle(restore = true) {
  const button = reading.value?.trigger
  reading.value = null
  if (restore && button?.isConnected) button.focus({ preventScroll: true })
}
