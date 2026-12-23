import { session } from './storage'

const KEY = 'doupu.checkout'
const KEEP = 30 * 60 * 1000

/**
 * 結帳頁填到一半的收件資料，登入過期再回來時不用重填。
 * 只存在這個分頁、最多 30 分鐘，而且綁定會員：別人來讀就直接丟掉。
 * 送出成功（結帳頁）和登出（stores/cart.js）時清掉。
 */
export const checkoutDraft = {
  read(userId) {
    try {
      const saved = JSON.parse(session.read(KEY))
      if (saved?.userId === userId && Date.now() - saved.savedAt < KEEP) return saved.values
    } catch {
      /* 壞掉的當作沒有 */
    }
    checkoutDraft.clear()
    return null
  },
  write(userId, values) {
    session.write(KEY, JSON.stringify({ userId, values, savedAt: Date.now() }))
  },
  clear: () => session.write(KEY, null),
}
