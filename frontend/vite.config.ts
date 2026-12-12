import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

// Pin the inventory to the packages actually used to build this bundle, not
// the ranges in package.json or the operator's workstation.
function installed(name: string): string {
  const file = new URL('./node_modules/' + name + '/package.json', import.meta.url)
  return JSON.parse(readFileSync(file, 'utf8')).version
}

const uiStack = Object.fromEntries([
  'vue', 'vue-router', 'vue-i18n', 'pinia', '@tanstack/vue-query', 'echarts', 'gridstack',
  'tailwindcss', 'reka-ui', 'tus-js-client', 'typescript', 'vite',
].map(name => [name, installed(name)]))

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  // vue-i18n's compile-time switches (ADR-033): the composition API only, so the legacy one is left out
  // of the bundle; no globally registered components; no devtools in production; and the message
  // compiler kept, because messages are plain JSON compiled - without eval - when first used.
  define: {
    __UI_STACK__: JSON.stringify({ ...uiStack, 'Node.js': process.versions.node }),
    __VUE_I18N_LEGACY_API__: false,
    __VUE_I18N_FULL_INSTALL__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
    __INTLIFY_DROP_MESSAGE_COMPILER__: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Proxy in development so the browser talks to one origin. This keeps cookies
    // first-party for the session work in Phase 2 and sidesteps CORS entirely.
    proxy: {
      '/api': {
        target: process.env.VITE_API_BASE_URL ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Charts are the heaviest dependency by far. Splitting them out means the shell
    // and any non-charting route are not held back by a large parse.
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/echarts') || id.includes('node_modules/zrender')) {
            return 'echarts'
          }
          return undefined
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
})
