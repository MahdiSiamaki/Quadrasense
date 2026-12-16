import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Article, ArticleId } from './index'
import en from './en.json'
import fa from './fa.json'

// Both entry points are lazy. Only the reader and its side panel load article text.
export function useArticles() {
  const { locale } = useI18n()
  return computed<Record<ArticleId, Article>>(() => locale.value === 'fa' ? fa : en)
}
