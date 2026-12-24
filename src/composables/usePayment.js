import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '@/lib/api'

/** 開始付款：向後端要付款表單，再用瀏覽器 POST 到綠界。成功後整個網頁會離開，所以 starting 不會變回 false。
 * 等待中客人已經去了別頁就不帶走，left 會是 true。 */
export function usePayment() {
  const starting = ref(false)
  const left = ref(false)

  /** 失敗會丟 ApiError */
  async function pay(orderId) {
    if (starting.value) return
    starting.value = true
    try {
      const { action, fields } = await api.post(`/orders/${orderId}/payments`)
      if (left.value) return
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = action
      form.hidden = true
      for (const [name, value] of Object.entries(fields)) {
        form.append(Object.assign(document.createElement('input'), { type: 'hidden', name, value }))
      }
      document.body.append(form)
      form.submit()
      form.remove()
    } catch (e) {
      starting.value = false
      throw e
    }
  }

  // 從綠界按上一頁，瀏覽器可能直接還原離開前的畫面
  const onShow = (e) => e.persisted && (starting.value = false)
  onMounted(() => window.addEventListener('pageshow', onShow))
  onBeforeUnmount(() => {
    left.value = true
    window.removeEventListener('pageshow', onShow)
  })

  return { starting, left, pay }
}
