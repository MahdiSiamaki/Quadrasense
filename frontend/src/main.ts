import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { router } from './router'
import { queryClient } from './lib/queryClient'
import { watchActivity } from './api/activity'
import { i18n, withoutDisplayMarks } from './i18n'
import './design-system/tokens.css'
import './design-system/fonts.css'
import './design-system/appearance.css'

const app = createApp(App)

app.use(createPinia())
// The words, in the person's language (docs/architecture/22-internationalization.md).
app.use(i18n)
app.use(router)
// The client is created in lib/queryClient so the navigation guard and the components share one
// cache: the guard resolves the signed-in user before any component mounts, and every component
// then reads that same answer instead of fetching it again.
app.use(VueQueryPlugin, { queryClient })

// What the person does decides whether a request keeps their session awake (ADR-027).
watchActivity()

// Leave native copying alone unless a selection includes a display-only mark.
document.addEventListener('copy', (event) => {
  if (event.defaultPrevented || !event.clipboardData) return
  const selection = document.getSelection()?.toString()
  if (!selection?.includes('\u200f')) return
  event.clipboardData.setData('text/plain', withoutDisplayMarks(selection))
  event.preventDefault()
})

app.mount('#app')
