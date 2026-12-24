import { ref } from 'vue'
import { useToastStore } from '@/stores/toast'
import { isOutdated, reload } from '@/lib/reload'

/** 直接打開網址就下載失敗時的那一頁；沒有舊頁可以留著，由 App 顯示整塊說明 */
export const failedPage = ref(null)

/**
 * 每一頁的程式用到才下載。下載失敗時連結會像沒反應一樣，所以：
 * - 確定是網站更新過、舊檔已經不在：直接用新版打開要去的那一頁。
 * - 其他（網路不穩、瀏覽器看不懂程式）：說明並給一顆按鈕。不自動重整，因為使用者正要離開時，
 *   Safari 和 Firefox 會取消下載而出現同樣的錯誤，自動重整會把人拉回上一頁。
 */
export function recoverFromLoadFailure(router) {
  failedPage.value = null
  router.afterEach((to, from, failure) => {
    if (!failure) failedPage.value = null
  })
  let latest
  router.beforeEach((to) => void (latest = to))
  // 錯誤訊息每種瀏覽器都不同，所以不挑：換頁出錯一定要讓人知道
  router.onError(async (error, to) => {
    if (!router.currentRoute.value.matched.length) return (failedPage.value = to.fullPath)
    const outdated = await isOutdated()
    if (latest !== to) return // 等的時候已經去別頁了
    if (outdated) return reload(to.fullPath)
    useToastStore().error(FAILED, {
      action: { label: '重新載入', run: () => openAgain(router, to.fullPath) },
    })
  })
}

export const FAILED = '這一頁沒有載入成功，請確認網路。'

/** 斷線時不整頁重新載入，免得變成瀏覽器的錯誤頁 */
export const openAgain = (router, path) =>
  navigator.onLine ? reload(path) : router.push(path).catch(() => {})
