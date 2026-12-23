/* 無痕模式或關閉網站資料時，讀寫 storage 會丟錯；這裡吞掉，網站照常能用，只是記不住。 */
const wrap = (get) => ({
  read(key) {
    try {
      return get().getItem(key)
    } catch {
      return null
    }
  },
  write(key, value) {
    try {
      value == null ? get().removeItem(key) : get().setItem(key, value)
    } catch {
      /* 記不住就算了 */
    }
  },
})
export const local = wrap(() => window.localStorage)
export const session = wrap(() => window.sessionStorage)
