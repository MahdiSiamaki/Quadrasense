import { config } from '@vue/test-utils'
import { i18n } from '@/i18n'

/*
  Every component is mounted with the words installed, as main.ts installs them for the application:
  a translated component cannot render without them (docs/architecture/22-internationalization.md).
  The language starts as English, the default, for each test file.
*/
config.global.plugins = [...config.global.plugins, i18n]
