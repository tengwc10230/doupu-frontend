import { session } from './storage'

const KEEP = 30 * 60 * 1000

/**
 * 填到一半的表單，登入過期再回來時不用重填。
 * 只存在這個分頁、最多 30 分鐘，而且綁定會員：別人來讀就直接丟掉。
 * 登出時清掉有個資的（stores/cart.js）；商品內容不是個資，留著等店主回來。
 */
function draft(key) {
  const clear = () => session.write(key, null)
  return {
    read(userId) {
      try {
        const saved = JSON.parse(session.read(key))
        if (saved?.userId === userId && Date.now() - saved.savedAt < KEEP) return saved.values
      } catch {
        /* 壞掉的當作沒有 */
      }
      clear()
      return null
    },
    write: (userId, values) => session.write(key, JSON.stringify({ userId, values, savedAt: Date.now() })),
    clear,
  }
}

export const checkoutDraft = draft('doupu.checkout')
export const productDraft = draft('doupu.product')
/** 客人上次在購物車頁看到的內容，重新整理後才說得出哪裡變了 */
export const cartSeen = draft('doupu.seen')
