import { ref } from 'vue'
import { defineStore } from 'pinia'

let nextId = 0

/** 提示訊息。detail：第二行的小字。action: { label, to } 連到某頁，或 { label, run } 執行動作 */
export const useToastStore = defineStore('toast', () => {
  const list = ref([])

  function show(message, { tone = 'info', detail = '', action, duration = action ? 8000 : 5000 } = {}) {
    const id = ++nextId
    // 同一句話不要疊兩張
    list.value = [
      ...list.value.filter((t) => t.message !== message || t.detail !== detail),
      { id, message, detail, tone, action, duration },
    ].slice(-3)
    return id
  }
  const dismiss = (id) => (list.value = list.value.filter((t) => t.id !== id))

  return {
    list,
    dismiss,
    show,
    success: (message, options) => show(message, { ...options, tone: 'success' }),
    error: (message, options) => show(message, { ...options, tone: 'error' }),
  }
})
