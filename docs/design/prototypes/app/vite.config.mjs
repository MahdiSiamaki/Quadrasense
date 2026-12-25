// The product's own interface, whole, with made-up answers in place of the API: what the owner is asked to approve is the
// code that would be merged, not a drawing of it. Three builds make one folder:
//
//   LOOK=proposed  this checkout's frontend, into <out>/proposed
//   LOOK=today     the frontend of another checkout, on `main`, named in APP, into <out>/today
//   LOOK=review    the page around the two (./review), into <out>
//
//   cd frontend && LOOK=proposed npx vite build --config ../docs/design/prototypes/app/vite.config.mjs
//
// PROTOTYPES_OUT names <out>. Without it the builds go to frontend/node_modules/.prototype.
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const slashed = (name) => name.replaceAll('\\', '/')
const here = (name) => slashed(fileURLToPath(new URL(name, import.meta.url)))
const own = here('../../../../frontend')
const look = process.env.LOOK ?? 'review'
const app = look === 'today' ? slashed(path.resolve(process.env.APP ?? '')) : own
const out = slashed(path.resolve(process.env.PROTOTYPES_OUT ?? `${own}/node_modules/.prototype`))

// Read by the stand-in as `import.meta.env`; and no address of a real API from anyone's own settings.
process.env.VITE_PROTOTYPE_LOOK = look
process.env.VITE_API_BASE_URL = ''

const installed = createRequire(`${own}/package.json`)
const { loadConfigFromFile, mergeConfig } = await import(pathToFileURL(installed.resolve('vite')).href)

/** The prototype's files have no packages of their own: `vue` and the rest come from the app's. */
const packagesOfTheApp = {
  name: 'packages-of-the-app',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!slashed(importer ?? '').startsWith(here('./'))) return null
    // A helper the stand-in uses and today's interface does not have yet is this checkout's own. `@/` is a full path by now.
    if (slashed(id).startsWith(`${app}/src/`)) {
      const at = (root) => ['', '.ts', '/index.ts'].map((end) => root + slashed(id).slice(app.length) + end).find((file) => /\.\w+$/.test(file) && existsSync(file))
      return at(app) ? null : (at(own) ?? null)
    }
    return /^[a-z@][^:]*$/i.test(id) ? this.resolve(id, `${app}/src/main.ts`, { skipSelf: true }) : null
  },
}
const standIn = {
  name: 'stand-in-for-the-api',
  enforce: 'pre',
  resolveId(id, importer) {
    return id === 'vue-router' && slashed(importer ?? '').endsWith('/src/router/index.ts') ? here('./router.ts') : null
  },
  transform(code, id) {
    if (slashed(id) === `${app}/src/main.ts`) return { code: `import '${here('./api/install.ts')}'\n${code}`, map: null }
  },
  transformIndexHtml: {
    order: 'pre',
    handler: () => [{ tag: 'script', children: readFileSync(here('./api/start.js'), 'utf8'), injectTo: 'head-prepend' }],
  },
}

const version = async (env) => {
  const { config } = await loadConfigFromFile(env, `${app}/vite.config.ts`, app)
  // One script instead of a hundred and twenty: an artifact takes 256 files at a time.
  delete config.build.rollupOptions.output.manualChunks
  return mergeConfig(config, {
    root: app,
    base: './',
    envDir: here('./'),
    cacheDir: `${own}/node_modules/.vite-prototype-${look}`,
    plugins: [standIn, packagesOfTheApp],
    server: { port: look === 'today' ? 5192 : 5191, host: '127.0.0.1', proxy: { '/api': undefined }, fs: { strict: false } },
    build: { outDir: `${out}/${look}`, emptyOutDir: true, chunkSizeWarningLimit: 5000, reportCompressedSize: false, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
}

const review = () => ({
  root: here('./review'),
  base: './',
  cacheDir: `${own}/node_modules/.vite-prototype-review`,
  plugins: [packagesOfTheApp, installed('@vitejs/plugin-vue').default(), installed('@tailwindcss/vite').default()],
  resolve: { alias: { '@': `${own}/src` }, dedupe: ['vue'] },
  // The two versions lie in the same folder, so it is not emptied: remove <out>/assets by hand before a build that is published.
  build: { outDir: out, emptyOutDir: false, reportCompressedSize: false },
})

export default look === 'review' ? review : version
