// The design prototypes, built with the frontend's own packages, tokens and components and nothing else.
// They are documentation: no production file imports them, and the product's build does not read this folder.
//
//   cd frontend && npx vite --config ../docs/design/prototypes/vite.config.mjs
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const frontend = here('../../../frontend/').replaceAll('\\', '/')
const installed = createRequire(frontend + 'package.json')
const vue = installed('@vitejs/plugin-vue').default
const tailwind = installed('@tailwindcss/vite').default

/** This folder has no packages of its own: `vue` and the rest come from the frontend's. */
const packagesOfTheFrontend = {
  name: 'packages-of-the-frontend',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!importer || importer.replaceAll('\\', '/').startsWith(frontend) || !/^(?!@\/)[a-z@][^:]*$/i.test(id)) return null
    return this.resolve(id, frontend + 'src/main.ts', { skipSelf: true })
  },
}

export default {
  root: here('./'),
  base: './',
  cacheDir: frontend + 'node_modules/.vite-prototypes',
  plugins: [packagesOfTheFrontend, vue(), tailwind()],
  resolve: { alias: { '@': frontend + 'src' }, dedupe: ['vue'] },
  define: {
    __UI_STACK__: '{}',
    __VUE_I18N_LEGACY_API__: false,
    __VUE_I18N_FULL_INSTALL__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
    __INTLIFY_DROP_MESSAGE_COMPILER__: false,
  },
  server: { port: 5190, host: '127.0.0.1', fs: { allow: [here('../../../')] } },
  build: {
    outDir: process.env.PROTOTYPES_OUT ?? frontend + 'node_modules/.prototypes',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    rollupOptions: { input: { index: here('./index.html'), stage: here('./stage.html') } },
  },
}
