import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { i18n } from './locales'
import { applyHtmlLang } from './utils'
import './style.css'

applyHtmlLang(i18n.global.locale.value)

createApp(App).use(router).use(i18n).mount('#app')
