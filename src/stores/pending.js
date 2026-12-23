import { ref } from 'vue'
import { defineStore } from 'pinia'
import { session } from '@/lib/storage'

const KEY = 'doupu.pending'
const KEEP = 30 * 60 * 1000

/**
 * 未登入時想加的那一包豆子。
 *
 * 規則：
 * - 只記一包，後按的蓋掉先按的。
 * - 存 sessionStorage：重新整理還在，關掉分頁就忘記；超過 30 分鐘也忘記。
 * - 登入或註冊成功後加入購物車，並回到當時的頁面（見 useSession）。
 * - 送出前就先拿掉。寧可漏加、讓客人看到提示後再按一次，也不要重複加。
 */
export const usePendingStore = defineStore('pending', () => {
  const item = ref(read())

  function read() {
    try {
      const saved = JSON.parse(session.read(KEY))
      const fresh = saved && Date.now() - saved.savedAt < KEEP
      return fresh && Number.isInteger(saved.variantId) && Number.isInteger(saved.quantity) ? saved : null
    } catch {
      return null
    }
  }

  /** label 是給人看的品名，例如「衣索比亞 耶加雪菲｜淺焙，半磅」 */
  function remember({ variantId, quantity, label, returnTo }) {
    item.value = { variantId, quantity, label, returnTo, savedAt: Date.now() }
    session.write(KEY, JSON.stringify(item.value))
  }

  function forget() {
    item.value = null
    session.write(KEY, null)
  }

  /** 拿出來並忘記；過期就當作沒有 */
  function take() {
    const saved = item.value && Date.now() - item.value.savedAt < KEEP ? item.value : null
    forget()
    return saved
  }

  return { item, remember, forget, take }
})
