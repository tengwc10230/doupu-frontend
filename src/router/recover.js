import { useToastStore } from '@/stores/toast'
import { reload } from '@/lib/reload'

/**
 * 每一頁的程式用到才下載。下載失敗（網路不穩，或網站剛更新、舊檔已經不在）時，連結會像沒反應一樣，
 * 所以說明原因並給一顆按鈕。不自動重整：使用者正要離開時，Safari 和 Firefox 會取消下載而出現同樣的錯誤，
 * 自動重整會把人拉回上一頁。
 */
export function recoverFromLoadFailure(router) {
  router.onError((error, to) => {
    if (!/dynamically imported module|importing a module|preload CSS|module script/i.test(error.message))
      return
    useToastStore().error('這一頁沒有載入成功，請確認網路。', {
      action: {
        label: '重新載入',
        run: () => (navigator.onLine ? reload(to.fullPath) : router.push(to.fullPath).catch(() => {})),
      },
    })
  })
}
