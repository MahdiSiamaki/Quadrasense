import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

/*
  Unit tests for logic that decides behaviour: the dashboard draft, layout, lens, validation,
  migrations and templates, and the components that carry rules (a widget that must not query, a
  dialog that must not add an invalid widget).

  Tests live in tests/unit/, mirroring src/, so the production type-check (tsconfig.app.json, src
  only) and bundle never see them. happy-dom rather than jsdom: lighter, and nothing here needs
  layout - layout is proven in the browser by measurement (docs/architecture/16-ui-design-system.md).
*/
export default defineConfig({
  plugins: [vue()],
  // The same vue-i18n switches as vite.config.ts, so components are tested as they are built.
  define: {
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
  test: {
    environment: 'happy-dom',
    include: ['tests/unit/**/*.spec.ts'],
    setupFiles: ['tests/unit/setup.ts'],
    restoreMocks: true,
    // In the pipeline's image there is no transform cache, and a test that waits on a module the transform server is
    // still compiling for another file can pass the 5 s default: tests in three files did, different ones in each of
    // three runs of the whole suite on 2026-12-10, while main passed there. A test that hangs still fails, at 20 s.
    testTimeout: 20_000,
  },
})
