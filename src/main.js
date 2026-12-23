// 樣式要最先載入：它決定各層的先後，元件樣式才會排在 base 之後
import '@fontsource/noto-serif-tc/900.css'
import '@fontsource/cactus-classical-serif/400.css'
import './assets/main.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createWebHistory } from 'vue-router'
import App from './App.vue'
import { createAppRouter } from './router'
import { useAuthStore } from './stores/auth'
import { useCartStore } from './stores/cart'

const app = createApp(App).use(createPinia())

const auth = useAuthStore()
useCartStore() // 開始跟著登入狀態讀取和清空
auth.followOtherTabs()
auth.restore()

app.use(createAppRouter(createWebHistory())).mount('#app')
