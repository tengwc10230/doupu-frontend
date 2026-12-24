/** 整頁重新載入到某個路徑；獨立一檔，測試才換得掉 */
export const reload = (path) => location.assign(path)

/** 網站更新過、這個分頁還是舊版：最新首頁指到的主程式和現在跑的不一樣。連不上就當作不是。 */
export async function isOutdated() {
  const mine = document.querySelector('script[type=module][src*="/assets/"]')
  if (!mine) return false
  try {
    const res = await fetch('/', { cache: 'no-store' })
    return res.ok && !(await res.text()).includes(new URL(mine.src).pathname)
  } catch {
    return false
  }
}
