import { useToastStore } from '@/stores/toast'
import { session } from '@/lib/storage'
import { reload } from '@/lib/reload'

const KEY = 'doupu.reloaded'
const WAIT_MS = 10_000

/**
 * 每一頁的程式用到才下載。下載失敗（網路不穩，或網站剛更新、舊檔已經不在）時，連結會像沒反應一樣，
 * 所以改成整頁重新載入；斷線或剛重試過還是失敗，就用文字說明。
 */
export function recoverFromLoadFailure(router) {
  router.onError((error, to) => {
    if (!/dynamically imported module|importing a module|preload CSS|module script/i.test(error.message))
      return
    const again = Date.now() - Number(session.read(KEY) ?? 0) < WAIT_MS
    if (navigator.onLine && !again) {
      session.write(KEY, Date.now())
      return reload(to.fullPath)
    }
    useToastStore().error('這一頁沒有載入成功，請確認網路。', {
      action: { label: '再試一次', run: () => router.push(to.fullPath).catch(() => {}) },
    })
  })
}
