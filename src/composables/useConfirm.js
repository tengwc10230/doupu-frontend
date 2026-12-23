import { shallowRef } from 'vue'

/** 目前等待回答的確認視窗；由 ConfirmHost 顯示 */
export const pendingConfirm = shallowRef(null)

/**
 * const confirm = useConfirm()
 * if (await confirm({ title: '刪除這支豆子？', message: '刪掉就找不回來。', confirmLabel: '刪除', danger: true })) …
 */
export function useConfirm() {
  return (options) =>
    new Promise((resolve) => {
      pendingConfirm.value?.resolve(false)
      pendingConfirm.value = { confirmLabel: '確定', cancelLabel: '取消', ...options, resolve }
    })
}
