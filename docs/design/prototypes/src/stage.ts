import { createApp } from 'vue'
import { i18n } from '@/i18n'
import Stage from './Stage.vue'
import './stage.css'

createApp(Stage).use(i18n).mount('#stage')
