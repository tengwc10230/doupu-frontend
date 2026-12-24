import { vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { createAppRouter } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'

// 先載入所有頁面，換頁時才不用等動態 import
import.meta.glob('/src/views/{account,admin,shop}/*.vue', { eager: true })

let app

/** 在 jsdom 裡打開整個網站的某一頁，畫面和真的一樣，只有後端是假的 */
export async function visit(path, { token, prepare } = {}) {
  app?.unmount()
  // jsdom 沒有的瀏覽器功能；圖版不在這裡驗，永遠當作還沒捲到
  const Observer = class {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  // 圖版交給不會回應的 worker；jsdom 沒有 canvas，不能退回主執行緒畫
  vi.stubGlobal('OffscreenCanvas', class {})
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
    },
  )
  vi.stubGlobal('scrollTo', () => {})
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  document.body.innerHTML = '<div id="app"></div>'
  if (token) localStorage.setItem('doupu.token', token)

  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createAppRouter(createMemoryHistory())
  app = createApp(App).use(pinia).use(router)
  useCartStore()
  useAuthStore().restore()
  prepare?.(router)
  await router.push(path).catch((e) => {
    if (!prepare) throw e
  })
  app.mount('#app')
  await settle()
  return router
}

export async function settle() {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r))
  await nextTick()
}

const main = () => document.querySelector('#main')
export const text = () => main().textContent.replace(/\s+/g, ' ')
export const alerts = () =>
  [...main().querySelectorAll('[role=alert]')].map((e) => e.textContent.trim()).join(' ')
const named = (el) => (el.getAttribute('aria-label') ?? el.textContent).replace(/\s+/g, ' ').trim()

/** 用看得到的字找按鈕或連結 */
export function button(name, root = document) {
  const found = [...root.querySelectorAll('button, a')].find((b) => named(b) === name)
  if (!found) throw new Error(`沒有「${name}」這個按鈕`)
  return found
}
export async function press(name, root) {
  button(name, root).click()
  await settle()
}
/** 用標籤找輸入框 */
export function field(label, root = main()) {
  const found = [...root.querySelectorAll('label')].find((l) => named(l) === label)
  if (!found) throw new Error(`沒有「${label}」這個欄位`)
  return found.control
}
export async function fill(values, root) {
  for (const [label, value] of Object.entries(values)) {
    const el = field(label, root)
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }
  await nextTick()
}
export async function submit() {
  main()
    .querySelector('form')
    .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }))
  await settle()
}
export const errorOf = (label) => {
  const el = field(label)
  return el.getAttribute('aria-invalid')
    ? document.getElementById(el.getAttribute('aria-describedby').split(' ')[0]).textContent
    : ''
}
